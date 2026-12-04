import os
import re
import uuid
import socket
import struct
import secrets
import logging
from decimal import Decimal
from django.utils import timezone
from django.db import transaction, IntegrityError
from django.http import FileResponse, JsonResponse
from django.core.files.base import ContentFile
from django.core.cache import cache
from django.conf import settings
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.exceptions import ValidationError

logger = logging.getLogger(__name__)

from .models import QuoteRequest, QuoteAttachment, Quotation, QuotationItem
from .serializers import (
    QuoteRequestSerializer, QuotationSerializer,
    QuoteSubmitSerializer, AdminPrepareQuotationSerializer
)
from apps.products.models import Category
from apps.orders.models import Order, OrderItem
from apps.orders.pricing import quantize_money
from apps.core.throttling import QuoteSubmitThrottle
from apps.core.models import AuditLog
from apps.core.views import get_client_ip

ALLOWED_EXTENSIONS = {'pdf', 'png', 'jpg', 'jpeg', 'dwg', 'dxf', 'step', 'stp'}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB
MAX_TOTAL_UPLOAD_SIZE = 15 * 1024 * 1024  # 15 MB
MAX_FILES = 5

EXTENSION_MIME_MAP = {
    'pdf': 'application/pdf',
    'png': 'image/png',
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'dwg': 'image/vnd.dwg',
    'dxf': 'image/vnd.dxf',
    'step': 'model/step',
    'stp': 'model/step',
}

def clamav_scan_file(uploaded_file):
    """
    Scans an uploaded file stream using ClamAV clamd INSTREAM protocol over TCP.
    Raises ValidationError if malware is detected or clamd returns an error/is unreachable.
    """
    host = getattr(settings, 'CLAMAV_HOST', 'clamav')
    port = int(getattr(settings, 'CLAMAV_PORT', 3310))
    timeout = int(getattr(settings, 'CLAMAV_TIMEOUT', 10))

    uploaded_file.seek(0)
    try:
        with socket.create_connection((host, port), timeout=timeout) as sock:
            sock.settimeout(timeout)
            sock.sendall(b"zINSTREAM\0")
            while True:
                chunk = uploaded_file.read(8192)
                if not chunk:
                    break
                sock.sendall(struct.pack("!I", len(chunk)) + chunk)
            sock.sendall(struct.pack("!I", 0))

            chunks = []
            while True:
                data = sock.recv(4096)
                if not data:
                    break
                chunks.append(data)
                if b'\0' in data or b'\n' in data:
                    break
    finally:
        uploaded_file.seek(0)

    response = b''.join(chunks).decode('utf-8', errors='replace').strip('\x00\r\n ')
    if not response:
        raise RuntimeError("Empty response from ClamAV daemon.")
    if 'FOUND' in response:
        logger.warning("ClamAV detected malware in uploaded file '%s': %s", getattr(uploaded_file, 'name', 'unknown'), response)
        raise ValidationError("Uploaded file failed antivirus inspection and was rejected.")
    if not response.endswith('OK'):
        raise RuntimeError(f"Unexpected ClamAV response: {response}")


def scan_file_for_viruses(uploaded_file):
    """
    If QUOTE_AV_SCAN is enabled in settings, scan file with ClamAV or configured scanner.
    Raises ValidationError if infected or scanning fails when required.
    Fails closed if QUOTE_AV_SCAN is enabled and no scanner is configured or scanning fails.
    """
    if not getattr(settings, 'QUOTE_AV_SCAN', False):
        return
    scanner_fn = getattr(settings, 'AV_SCANNER_FUNCTION', None)
    if isinstance(scanner_fn, str):
        from django.utils.module_loading import import_string
        scanner_fn = import_string(scanner_fn)
    if callable(scanner_fn):
        try:
            scanner_fn(uploaded_file)
        except ValidationError:
            raise
        except Exception as exc:
            logger.error("Antivirus scanning error: %s", exc)
            raise ValidationError("Antivirus scanning service is currently unavailable. Upload rejected.")
    else:
        logger.error("QUOTE_AV_SCAN is enabled but no external scanner daemon configured. Rejecting upload (fail-closed).")
        raise ValidationError("Antivirus scanning service is currently unavailable. Upload rejected.")

def validate_and_sanitize_file(uploaded_file):
    scan_file_for_viruses(uploaded_file)

    if uploaded_file.size > MAX_FILE_SIZE:
        raise ValidationError(f"File '{uploaded_file.name}' exceeds the maximum allowed size of 10MB.")

    orig_name = os.path.basename(uploaded_file.name)
    ext = orig_name.rsplit('.', 1)[-1].lower() if '.' in orig_name else ''
    if ext not in ALLOWED_EXTENSIONS:
        raise ValidationError(f"File extension '.{ext}' is not permitted. Allowed extensions: {sorted(list(ALLOWED_EXTENSIONS))}")

    chunk = uploaded_file.read(512)
    uploaded_file.seek(0)

    # Reject executables
    if chunk.startswith(b'MZ') or chunk.startswith(b'\x7fELF') or chunk.startswith(b'#!'):
        raise ValidationError(f"File '{orig_name}' contains prohibited binary or executable signatures.")

    if ext == 'pdf' and not chunk.startswith(b'%PDF'):
        raise ValidationError(f"File '{orig_name}' does not match real PDF header.")
    elif ext == 'png' and not chunk.startswith(b'\x89PNG\r\n\x1a\n'):
        raise ValidationError(f"File '{orig_name}' does not match real PNG header.")
    elif ext in ('jpg', 'jpeg') and not chunk.startswith(b'\xff\xd8\xff'):
        raise ValidationError(f"File '{orig_name}' does not match real JPEG header.")
    elif ext == 'dwg':
        if not re.match(rb'^AC10\d{2}', chunk):
            raise ValidationError(f"File '{orig_name}' does not match real DWG header.")
    elif ext == 'dxf':
        if b'\x00' in chunk:
            raise ValidationError(f"File '{orig_name}' contains prohibited binary data for DXF.")
        stripped_chunk = chunk.lstrip()
        is_valid_dxf = (
            stripped_chunk.startswith(b'0\nSECTION') or 
            stripped_chunk.startswith(b'0\r\nSECTION') or
            stripped_chunk.startswith(b'999\n') or
            stripped_chunk.startswith(b'999\r\n') or
            stripped_chunk.startswith(b'AutoCAD DXF') or
            (b'SECTION' in chunk[:128] and (b'0\n' in chunk[:64] or b'0\r\n' in chunk[:64]))
        )
        if not is_valid_dxf:
            raise ValidationError(f"File '{orig_name}' does not match real DXF header.")
    elif ext in ('step', 'stp'):
        if not (chunk.startswith(b'ISO-10303-21') or b'ISO-10303-21' in chunk[:128]):
            raise ValidationError(f"File '{orig_name}' does not match ISO-10303 STEP header.")

    # Sanitize file name: remove path separators and non-standard characters, strip leading dots/spaces, limit length
    clean_name = "".join(c for c in orig_name if c.isalnum() or c in "._- ").strip()
    clean_name = clean_name.lstrip('. ')
    if len(clean_name) > 80:
        base, _, extension = clean_name.rpartition('.')
        if extension:
            clean_name = f"{base[:(80 - len(extension) - 1)]}.{extension}"
        else:
            clean_name = clean_name[:80]
    if not clean_name:
        clean_name = f"attachment_{uuid.uuid4().hex[:8]}.{ext}"
    return ext, clean_name

class QuoteSubmitView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [QuoteSubmitThrottle]

    def dispatch(self, request, *args, **kwargs):
        content_length = request.META.get('CONTENT_LENGTH')
        if content_length:
            try:
                if int(content_length) > 16 * 1024 * 1024:
                    return JsonResponse(
                        {'error': 'Upload size exceeds maximum allowed limit of 16MB.'},
                        status=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE
                    )
            except (ValueError, TypeError):
                pass
        return super().dispatch(request, *args, **kwargs)

    def post(self, request):
        user_identifier = str(request.user.id) if request.user.is_authenticated else get_client_ip(request)
        quota_key = f"quotation_daily_upload_quota_{user_identifier}"
        current_count = cache.get(quota_key, 0)
        if current_count >= 20:
            return Response(
                {'error': 'Daily quotation upload quota exceeded (maximum 20 uploads per day).'},
                status=status.HTTP_429_TOO_MANY_REQUESTS
            )

        serializer = QuoteSubmitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        # Honeypot spam check
        if serializer.validated_data.get('website'):
            return Response({
                'message': 'Quote request received successfully.',
                'quote_number': 'JY-QR-SPAM-SUPPRESSED',
                'id': str(uuid.uuid4())
            }, status=status.HTTP_201_CREATED)

        category_id = serializer.validated_data['category_id']
        try:
            category = Category.objects.get(id=category_id)
        except Category.DoesNotExist:
            return Response({'error': 'Invalid category.'}, status=status.HTTP_400_BAD_REQUEST)

        files = request.FILES.getlist('attachments')
        if len(files) > MAX_FILES:
            return Response({
                'error': f"A maximum of {MAX_FILES} attachments can be uploaded per quote request."
            }, status=status.HTTP_400_BAD_REQUEST)

        if sum(f.size for f in files) > MAX_TOTAL_UPLOAD_SIZE:
            return Response({
                'error': "Total upload size exceeds maximum allowed limit of 15MB."
            }, status=status.HTTP_400_BAD_REQUEST)

        # Pre-validate all files before creating records
        validated_files = []
        for f in files:
            ext, clean_name = validate_and_sanitize_file(f)
            validated_files.append((f, ext, clean_name))

        # Collision-safe quote number with retry loop
        year = timezone.now().year
        quote_request = None
        user = request.user if request.user.is_authenticated else None

        for attempt in range(5):
            quote_number = f"JY-QR-{year}-{secrets.token_hex(3).upper()}"
            try:
                with transaction.atomic():
                    quote_request = QuoteRequest.objects.create(
                        quote_number=quote_number,
                        user=user,
                        customer_name=serializer.validated_data['customer_name'],
                        customer_email=serializer.validated_data['customer_email'],
                        customer_phone=serializer.validated_data['customer_phone'],
                        category=category,
                        dimensions_text=serializer.validated_data['dimensions_text'],
                        material_preference=serializer.validated_data.get('material_preference', ''),
                        finish_preference=serializer.validated_data.get('finish_preference', ''),
                        installation_required=serializer.validated_data.get('installation_required', False),
                        project_location=serializer.validated_data['project_location'],
                        additional_notes=serializer.validated_data.get('additional_notes', ''),
                        status='Pending'
                    )

                    # Save files under random UUID names
                    for orig_file, ext, clean_name in validated_files:
                        rand_filename = f"{uuid.uuid4()}.{ext}"
                        orig_file.seek(0)
                        file_content = orig_file.read()
                        attachment = QuoteAttachment(
                            quote_request=quote_request,
                            file_name=clean_name,
                            file_type=EXTENSION_MIME_MAP.get(ext, 'application/octet-stream')
                        )
                        attachment.file.save(rand_filename, ContentFile(file_content), save=True)
                break
            except IntegrityError:
                if attempt == 4:
                    raise

        if cache.get(quota_key) is None:
            cache.set(quota_key, 1, timeout=86400)
        else:
            try:
                cache.incr(quota_key)
            except Exception:
                cache.set(quota_key, current_count + 1, timeout=86400)

        return Response({
            'message': 'Quote request received successfully. Our engineering team will review your specifications.',
            'quote_number': quote_request.quote_number,
            'id': str(quote_request.id),
        }, status=status.HTTP_201_CREATED)

class CustomerQuoteListView(generics.ListAPIView):
    serializer_class = QuoteRequestSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return QuoteRequest.objects.filter(user=self.request.user).select_related('category', 'quotation').prefetch_related('attachments')

class CustomerQuoteDetailView(generics.RetrieveAPIView):
    serializer_class = QuoteRequestSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return QuoteRequest.objects.filter(user=self.request.user).select_related('category', 'quotation').prefetch_related('attachments')

class CustomerQuoteRespondView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):
        try:
            quote_req = QuoteRequest.objects.select_for_update().get(id=pk, user=request.user)
        except QuoteRequest.DoesNotExist:
            return Response({'error': 'Quote request not found.'}, status=status.HTTP_404_NOT_FOUND)

        action = request.data.get('action')
        if action == 'ACCEPT':
            # Double submit protection
            if quote_req.status == 'Converted to Order':
                existing_order = Order.objects.filter(
                    user=request.user,
                    shipping_address_snapshot__quote_number=quote_req.quote_number
                ).first()
                if existing_order:
                    return Response({
                        'message': 'Quotation already converted to Order.',
                        'status': quote_req.status,
                        'order_number': existing_order.order_number,
                        'order_id': str(existing_order.id)
                    })

            if quote_req.status not in ['Quotation Prepared', 'Sent to Customer']:
                return Response({'error': 'Quotation is not in a payable or reviewable state.'}, status=status.HTTP_400_BAD_REQUEST)

            quotation = getattr(quote_req, 'quotation', None)
            if not quotation:
                return Response({'error': 'No quotation has been prepared for this request.'}, status=status.HTTP_400_BAD_REQUEST)

            if quotation.valid_until and quotation.valid_until < timezone.now().date():
                return Response({'error': 'This quotation has expired and can no longer be accepted.'}, status=status.HTTP_400_BAD_REQUEST)

            # Enforce same pending-order cap and email verification gates as CheckoutInitiateView
            pending_orders_count = Order.objects.filter(user=request.user, status='Pending').count()
            if pending_orders_count >= 3:
                return Response(
                    {'error': 'Maximum open pending orders limit reached (max 3). Please complete or cancel existing pending orders before placing a new one.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if getattr(settings, 'REQUIRE_EMAIL_VERIFICATION', False) and not request.user.is_verified:
                return Response(
                    {'error': 'Please verify your email address before placing an order.'},
                    status=status.HTTP_403_FORBIDDEN
                )

            year = timezone.now().year
            order = None
            for attempt in range(5):
                order_number = f"JY-ORD-{year}-{secrets.token_hex(3).upper()}"
                try:
                    with transaction.atomic():
                        order = Order.objects.create(
                            order_number=order_number,
                            user=request.user,
                            status='Pending',
                            subtotal=quotation.subtotal,
                            tax_amount=quotation.tax_amount,
                            shipping_amount=quotation.shipping_amount,
                            total_amount=quotation.total_amount,
                            payment_status='Pending',
                            shipping_address_snapshot={
                                'project_location': quote_req.project_location,
                                'quote_number': quote_req.quote_number
                            },
                            billing_address_snapshot={}
                        )
                    break
                except IntegrityError:
                    if attempt == 4:
                        raise

            for itm in quotation.items.all():
                OrderItem.objects.create(
                    order=order,
                    product=None,
                    title_snapshot=itm.description,
                    sku_snapshot=f"CUSTOM-{quote_req.category.slug.upper()}",
                    quantity=itm.quantity,
                    unit_price=itm.unit_price,
                    total_price=itm.total_price
                )

            quote_req.status = 'Converted to Order'
            quote_req.save()

            return Response({
                'message': 'Quotation accepted and converted to Order.',
                'status': quote_req.status,
                'order_number': order.order_number,
                'order_id': str(order.id)
            })

        elif action == 'REJECT':
            if quote_req.status not in ['Quotation Prepared', 'Sent to Customer']:
                return Response(
                    {'error': f'Quote in state "{quote_req.status}" cannot be rejected.'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            quote_req.status = 'Rejected'
            quote_req.save()
            return Response({'message': 'Quotation rejected.', 'status': quote_req.status})

        return Response({'error': 'Invalid action. Must be ACCEPT or REJECT.'}, status=status.HTTP_400_BAD_REQUEST)

from apps.core.permissions import IsStaffOrAdminRole, IsSupportOrHigher, IsAdminReadOnlyOrWriteRole

class AdminQuoteListView(generics.ListAPIView):
    serializer_class = QuoteRequestSerializer
    permission_classes = [IsAdminReadOnlyOrWriteRole]

    def get_queryset(self):
        qs = QuoteRequest.objects.all().select_related('category', 'quotation').prefetch_related('attachments')
        stat = self.request.query_params.get('status')
        if stat:
            qs = qs.filter(status=stat)
        return qs

class AdminQuoteDetailView(generics.RetrieveAPIView):
    serializer_class = QuoteRequestSerializer
    permission_classes = [IsAdminReadOnlyOrWriteRole]
    queryset = QuoteRequest.objects.all().select_related('category', 'quotation').prefetch_related('attachments')

class AdminPrepareQuotationView(APIView):
    permission_classes = [IsSupportOrHigher]

    @transaction.atomic
    def post(self, request, pk):
        try:
            quote_req = QuoteRequest.objects.select_for_update().get(id=pk)
        except QuoteRequest.DoesNotExist:
            return Response({'error': 'Quote request not found.'}, status=status.HTTP_404_NOT_FOUND)

        if quote_req.status in ['Accepted', 'Converted to Order', 'Rejected', 'Cancelled']:
            return Response({
                'error': f"Cannot prepare quotation when quote status is '{quote_req.status}'."
            }, status=status.HTTP_400_BAD_REQUEST)

        serializer = AdminPrepareQuotationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        items_data = serializer.validated_data['items']
        subtotal = Decimal('0.00')
        for item in items_data:
            qty = Decimal(str(item['quantity']))
            unit_price = quantize_money(item['unit_price'])
            subtotal += quantize_money(qty * unit_price)

        tax_rate = serializer.validated_data.get('tax_rate', Decimal('0.18'))
        tax_amount = quantize_money(subtotal * tax_rate)
        shipping_amount = quantize_money(serializer.validated_data.get('shipping_amount', Decimal('0.00')))
        total_amount = quantize_money(subtotal + tax_amount + shipping_amount)

        year = timezone.now().year
        existing_quotation = getattr(quote_req, 'quotation', None)
        if existing_quotation:
            quotation_number = existing_quotation.quotation_number
        else:
            for attempt in range(5):
                quotation_number = f"JY-QT-{year}-{secrets.token_hex(3).upper()}"
                if not Quotation.objects.filter(quotation_number=quotation_number).exists():
                    break

        quotation, created = Quotation.objects.update_or_create(
            quote_request=quote_req,
            defaults={
                'quotation_number': quotation_number,
                'prepared_by': request.user,
                'admin_notes': serializer.validated_data.get('admin_notes', ''),
                'subtotal': subtotal,
                'tax_amount': tax_amount,
                'shipping_amount': shipping_amount,
                'total_amount': total_amount,
                'valid_until': serializer.validated_data.get('valid_until'),
            }
        )
        quotation.items.all().delete()
        for item in items_data:
            QuotationItem.objects.create(
                quotation=quotation,
                description=item['description'],
                quantity=item['quantity'],
                unit_price=quantize_money(item['unit_price']),
                total_price=quantize_money(Decimal(str(item['quantity'])) * quantize_money(item['unit_price']))
            )

        quote_req.status = 'Sent to Customer'
        quote_req.save()

        AuditLog.objects.create(
            user=request.user,
            action='PREPARE_QUOTATION',
            model_name='Quotation',
            object_id=str(quotation.id),
            ip_address=get_client_ip(request) or None,
            changes_json={
                'quote_number': quote_req.quote_number,
                'quotation_number': quotation.quotation_number,
                'total_amount': str(quotation.total_amount)
            }
        )

        return Response({
            'message': 'Quotation prepared and sent to customer.',
            'quotation_number': quotation.quotation_number,
            'total_amount': str(quotation.total_amount),
            'status': quote_req.status
        }, status=status.HTTP_201_CREATED)

class QuoteAttachmentDownloadView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        try:
            attachment = QuoteAttachment.objects.select_related('quote_request').get(id=pk)
        except QuoteAttachment.DoesNotExist:
            return Response({'error': 'Attachment not found.'}, status=status.HTTP_404_NOT_FOUND)

        is_owner = (attachment.quote_request.user_id == request.user.id)
        is_staff_user = request.user.role in ('STAFF', 'SUPPORT_ADMIN', 'ADMIN', 'SUPER_ADMIN')
        if not (is_owner or is_staff_user):
            return Response({'error': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)

        if not attachment.file:
            return Response({'error': 'File not found.'}, status=status.HTTP_404_NOT_FOUND)

        response = FileResponse(attachment.file.open('rb'), as_attachment=True, filename=attachment.file_name)
        response['X-Content-Type-Options'] = 'nosniff'
        return response
