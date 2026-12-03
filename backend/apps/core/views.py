import logging
import re
import hashlib
from decimal import Decimal
from django.conf import settings
from django.db import transaction
from django.db.models import Sum, Count
from django.contrib.auth import authenticate
from django.contrib.auth.tokens import default_token_generator
from django.core.signing import TimestampSigner, BadSignature
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode
from django.utils.encoding import force_bytes, force_str
from django.utils import timezone
from django.core.mail import send_mail
from django.contrib.auth.password_validation import validate_password
from rest_framework import generics, status, permissions
from rest_framework.throttling import BaseThrottle
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .models import User, Address, CustomerProfile, AuditLog
from .serializers import (
    UserSerializer, RegisterSerializer, AddressSerializer, PasswordChangeSerializer, LoginSerializer
)
from .permissions import IsStaffOrAdminRole, IsSupportOrHigher, IsAdminReadOnlyOrWriteRole
from .throttling import (
    LoginIPThrottle, LoginEmailThrottle, RegisterThrottle, QuoteSubmitThrottle,
    PasswordResetThrottle, EmailVerifyThrottle, TokenRefreshThrottle,
    is_account_locked, record_failed_attempt, clear_failed_attempts
)
from apps.orders.pricing import quantize_money

logger = logging.getLogger('security')

def sanitize_email_for_log(email_val):
    if not isinstance(email_val, str):
        return 'invalid_type'
    clean = re.sub(r'[\r\n\x00-\x1f\x7f-\x9f]', '', email_val)
    h = hashlib.sha256(clean.encode('utf-8')).hexdigest()[:12]
    return f"{clean[:3]}...@{h}" if '@' in clean else h

def get_client_ip(request):
    return BaseThrottle().get_ident(request)

from datetime import timedelta

def generate_tokens_for_user(user):
    from apps.payments.permissions import RoleHierarchy
    refresh = RefreshToken.for_user(user)
    is_admin = getattr(user, 'is_superuser', False) or (getattr(user, 'role', '') in RoleHierarchy.ALL_ADMIN_ROLES)
    if is_admin:
        refresh.set_exp(lifetime=timedelta(hours=8))
    else:
        refresh.set_exp(lifetime=timedelta(days=7))
    return {
        'refresh': str(refresh),
        'access': str(refresh.access_token),
        'refresh_obj': refresh,
    }

def set_refresh_cookie(response, refresh_token, user=None):
    from apps.payments.permissions import RoleHierarchy
    cookie_domain = getattr(settings, 'SESSION_COOKIE_DOMAIN', None)
    is_admin = bool(
        user and (getattr(user, 'is_superuser', False) or (getattr(user, 'role', '') in RoleHierarchy.ALL_ADMIN_ROLES))
    )
    max_age = 8 * 3600 if is_admin else 7 * 24 * 3600
    response.set_cookie(
        key='refresh_token',
        value=str(refresh_token),
        httponly=True,
        secure=not settings.DEBUG,
        samesite='Strict',
        max_age=max_age,
        path='/api/v1/auth/',
        domain=cookie_domain,
    )

def merge_guest_cart(request, user):
    if not request.session.session_key:
        return
    from apps.orders.models import Cart, CartItem
    guest_cart = Cart.objects.filter(session_key=request.session.session_key).first()
    if not guest_cart:
        return

    with transaction.atomic():
        user_cart, _ = Cart.objects.get_or_create(user=user)
        for item in list(guest_cart.items.all()):
            existing_items = CartItem.objects.filter(
                cart=user_cart,
                product=item.product,
                variant=item.variant
            )
            existing = existing_items.first()
            if existing is not None:
                if existing_items.count() > 1:
                    total_qty = sum(ei.quantity for ei in existing_items)
                    existing_items.exclude(id=existing.id).delete()
                    existing.quantity = min(total_qty + item.quantity, 1000)
                else:
                    existing.quantity = min(existing.quantity + item.quantity, 1000)
                existing.save()
                item.delete()
            else:
                item.cart = user_cart
                item.save()
        guest_cart.delete()

class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]
    throttle_classes = [RegisterThrottle]

    def create(self, request, *args, **kwargs):
        email = request.data.get('email', '').strip().lower()
        generic_msg = 'Registration request received. If this email is not registered, an account has been created. Please check your email.'

        if User.objects.filter(email__iexact=email).exists():
            try:
                send_mail(
                    subject="Account Notice - Jyoti Engineering",
                    message="Hello,\n\nYou attempted to register with an email address that already has an account.\nIf this was you, please log in or request a password reset.\n\nJyoti Engineering Team",
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[email],
                    fail_silently=True,
                )
            except Exception as e:
                logger.error("Failed to send already-exists email: %s", str(e))
            return Response({'message': generic_msg}, status=status.HTTP_201_CREATED)

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        merge_guest_cart(request, user)

        # Dispatch email verification token
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = email_verification_token_generator.make_token(user)
        frontend_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
        verify_url = f"{frontend_url}/verify-email?uid={uid}&token={token}"
        try:
            send_mail(
                subject="Verify Your Email - Jyoti Engineering",
                message=f"Hello {user.first_name},\n\nPlease verify your email address by visiting:\n{verify_url}",
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=True,
            )
        except Exception as e:
            logger.error("Failed to send verification email on registration: %s", str(e))

        return Response({'message': generic_msg}, status=status.HTTP_201_CREATED)

class LoginView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [LoginIPThrottle, LoginEmailThrottle]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        email = serializer.validated_data['email']
        password = serializer.validated_data['password']
        ip = get_client_ip(request)
        masked_email = sanitize_email_for_log(email)

        if is_account_locked(email, ip):
            logger.warning("Account temporarily locked for email_ref %s from IP %s", masked_email, ip)
            return Response(
                {'error': 'Account temporarily locked due to multiple failed login attempts. Please try again in 5 minutes.'},
                status=status.HTTP_429_TOO_MANY_REQUESTS
            )

        user = authenticate(request, email=email, password=password)
        if not user:
            attempts = record_failed_attempt(email, ip)
            logger.warning("Failed login attempt #%d for email_ref %s from IP %s", attempts, masked_email, ip)
            return Response({'error': 'Invalid email or password.'}, status=status.HTTP_401_UNAUTHORIZED)

        # Admin TOTP / MFA verification
        from apps.payments.permissions import RoleHierarchy
        user_role = getattr(user, 'role', None)
        is_admin_or_superuser = getattr(user, 'is_superuser', False) or (user_role in RoleHierarchy.ALL_ADMIN_ROLES)
        if isinstance(user, User) and is_admin_or_superuser:
            otp_token = request.data.get('otp_token') or request.data.get('totp')
            device = None
            if otp_token:
                from django_otp import match_token
                device = match_token(user, str(otp_token))
            if not device:
                from django_otp.plugins.otp_totp.models import TOTPDevice
                from django_otp.plugins.otp_static.models import StaticDevice
                has_devices = (
                    TOTPDevice.objects.filter(user=user, confirmed=True).exists() or
                    StaticDevice.objects.filter(user=user, confirmed=True).exists()
                )
                mfa_mandatory = (not settings.DEBUG) or getattr(settings, 'REQUIRE_ADMIN_MFA', False)
                if not has_devices and mfa_mandatory:
                    if otp_token:
                        attempts = record_failed_attempt(email, ip)
                        logger.warning("Failed MFA attempt #%d (unenrolled) for email_ref %s from IP %s", attempts, masked_email, ip)
                    return Response({
                        'mfa_enroll_required': True,
                        'error': 'MFA enrollment is required for administrator accounts. Please enroll an MFA device before logging in.'
                    }, status=status.HTTP_403_FORBIDDEN)

                if has_devices or mfa_mandatory:
                    if not otp_token:
                        return Response({
                            'mfa_required': True,
                            'error': 'Two-factor authentication code (TOTP or recovery code) is required for administrator accounts.'
                        }, status=status.HTTP_403_FORBIDDEN)
                    attempts = record_failed_attempt(email, ip)
                    logger.warning("Failed MFA attempt #%d for email_ref %s from IP %s", attempts, masked_email, ip)
                    return Response({
                        'error': 'Invalid two-factor authentication code.'
                    }, status=status.HTTP_403_FORBIDDEN)

        clear_failed_attempts(email, ip)
        merge_guest_cart(request, user)
        tokens = generate_tokens_for_user(user)
        response = Response({
            'user': UserSerializer(user).data,
            'tokens': {
                'access': tokens['access'],
            }
        })
        set_refresh_cookie(response, tokens['refresh'], user=user)
        return response

class CustomTokenRefreshView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [TokenRefreshThrottle]
    throttle_scope = 'token_refresh'

    def post(self, request):
        token_str = request.COOKIES.get('refresh_token')
        if not token_str:
            return Response({'error': 'Refresh token not found in cookie.'}, status=status.HTTP_401_UNAUTHORIZED)

        try:
            refresh = RefreshToken(token_str)
            user_id = refresh.get('user_id')
            user = User.objects.get(id=user_id)
            if not user.is_active:
                return Response({'error': 'User account is inactive.'}, status=status.HTTP_401_UNAUTHORIZED)

            new_access = str(refresh.access_token)
            if getattr(settings, 'SIMPLE_JWT', {}).get('ROTATE_REFRESH_TOKENS', False):
                refresh.blacklist()
                tokens = generate_tokens_for_user(user)
                response = Response({
                    'access': tokens['access'],
                })
                set_refresh_cookie(response, tokens['refresh'], user=user)
                return response
            else:
                return Response({'access': new_access})
        except Exception as e:
            # Token reuse/theft detection: if a blacklisted token is replayed, revoke entire token family
            from rest_framework_simplejwt.token_blacklist.models import OutstandingToken, BlacklistedToken
            try:
                outstanding = OutstandingToken.objects.filter(token=str(token_str)).select_related('user').first()
                if outstanding and hasattr(outstanding, 'blacklistedtoken'):
                    user = outstanding.user
                    if user is not None:
                        logger.warning(
                            "Refresh token reuse/theft detected for user %s! Revoking all outstanding tokens.",
                            user.id
                        )
                        for ot in OutstandingToken.objects.filter(user=user):
                            BlacklistedToken.objects.get_or_create(token=ot)
            except Exception as audit_err:
                logger.error("Error handling token reuse detection: %s", audit_err)

            return Response({'error': 'Invalid or expired refresh token.'}, status=status.HTTP_401_UNAUTHORIZED)

class LogoutView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        token_str = request.COOKIES.get('refresh_token') or request.data.get('refresh')
        if token_str:
            try:
                refresh = RefreshToken(token_str)
                refresh.blacklist()
            except Exception:
                pass

        cookie_domain = getattr(settings, 'SESSION_COOKIE_DOMAIN', None)
        response = Response({'message': 'Logged out successfully.'})
        response.delete_cookie('refresh_token', path='/api/v1/auth/', domain=cookie_domain)
        return response

class PasswordChangeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = PasswordChangeSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data['new_password'])
        request.user.save()

        # Invalidate/blacklist all existing sessions and refresh tokens on password change
        try:
            from rest_framework_simplejwt.token_blacklist.models import OutstandingToken, BlacklistedToken
            for t in OutstandingToken.objects.filter(user=request.user):
                BlacklistedToken.objects.get_or_create(token=t)
        except Exception as e:
            logger.warning("Error blacklisting outstanding tokens on password change: %s", str(e))

        return Response({'message': 'Password updated successfully. All other sessions have been logged out.'})

class PasswordResetRequestView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [PasswordResetThrottle]

    def post(self, request):
        email = request.data.get('email', '').strip().lower()
        if not email:
            return Response({'error': 'Email is required.'}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.filter(email__iexact=email).first()
        if user and user.is_active:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            frontend_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
            reset_url = f"{frontend_url}/reset-password?uid={uid}&token={token}"
            try:
                send_mail(
                    subject="Password Reset Request - Jyoti Engineering",
                    message=f"Hello {user.first_name},\n\nYou requested a password reset. Click the link below to set a new password:\n{reset_url}\n\nIf you did not request this, please ignore this email.",
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[user.email],
                    fail_silently=True,
                )
            except Exception as e:
                logger.error("Failed to send password reset email: %s", str(e))

        return Response({
            'message': 'If an account exists with this email address, a password reset link has been dispatched.'
        })

class PasswordResetConfirmView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [PasswordResetThrottle]

    def post(self, request):
        uidb64 = request.data.get('uid', '')
        token = request.data.get('token', '')
        new_password = request.data.get('new_password', '')

        if not uidb64 or not token or not new_password:
            return Response({'error': 'uid, token, and new_password are required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            uid = force_str(urlsafe_base64_decode(uidb64))
            user = User.objects.get(pk=uid)
        except Exception:
            return Response({'error': 'Invalid or expired password reset link.'}, status=status.HTTP_400_BAD_REQUEST)

        if not user.is_active or not default_token_generator.check_token(user, token):
            return Response({'error': 'Invalid or expired password reset link.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            validate_password(new_password, user)
        except Exception as e:
            return Response({'error': list(e.messages) if hasattr(e, 'messages') else str(e)}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(new_password)
        user.save()

        # Invalidate all existing sessions
        try:
            from rest_framework_simplejwt.token_blacklist.models import OutstandingToken, BlacklistedToken
            for t in OutstandingToken.objects.filter(user=user):
                BlacklistedToken.objects.get_or_create(token=t)
        except Exception:
            pass

        return Response({'message': 'Password has been reset successfully. You may now log in.'})

from .tokens import email_verification_token_generator

email_verification_signer = TimestampSigner(salt='email-verification')

class SendVerificationEmailView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [EmailVerifyThrottle]

    def post(self, request):
        user = request.user
        if user.is_verified:
            return Response({'message': 'Email address is already verified.'})

        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = email_verification_token_generator.make_token(user)
        frontend_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
        verify_url = f"{frontend_url}/verify-email?uid={uid}&token={token}"

        try:
            send_mail(
                subject="Verify Your Email - Jyoti Engineering",
                message=f"Hello {user.first_name},\n\nPlease verify your email address by visiting:\n{verify_url}",
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=True,
            )
        except Exception as e:
            logger.error("Failed to send verification email: %s", str(e))

        return Response({'message': 'Verification email dispatched.'})

class VerifyEmailView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [EmailVerifyThrottle]

    def post(self, request):
        uidb64 = request.data.get('uid') or request.query_params.get('uid')
        token = request.data.get('token') or request.query_params.get('token')

        if not uidb64 or not token:
            return Response({'error': 'uid and token are required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            uid = force_str(urlsafe_base64_decode(uidb64))
            user = User.objects.get(pk=uid)
        except Exception:
            return Response({'error': 'Invalid verification link.'}, status=status.HTTP_400_BAD_REQUEST)

        # Check token with email_verification_token_generator (or legacy signer fallback)
        is_valid = email_verification_token_generator.check_token(user, token)
        if not is_valid:
            try:
                signed_pk = email_verification_signer.unsign(token, max_age=86400 * 3)
                if signed_pk == str(user.pk):
                    is_valid = True
            except BadSignature:
                pass

        if not is_valid:
            return Response({'error': 'Invalid or expired verification token.'}, status=status.HTTP_400_BAD_REQUEST)

        user.is_verified = True
        user.save(update_fields=['is_verified'])

        return Response({'message': 'Email address verified successfully.', 'is_verified': True})

class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user

    def delete(self, request, *args, **kwargs):
        """
        DPDP Act 2023 Section 12 - Right to Erasure of Personal Data:
        Anonymizes customer personal details, deactivates account, deletes stored addresses,
        clears active cart, invalidates tokens, and records an audit log while retaining
        financial transaction history for statutory tax compliance (CGST Act Sec 36).
        """
        user = request.user
        if user.is_superuser:
            return Response(
                {'error': 'Superuser accounts cannot be deleted via the public profile endpoint.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        raw_password = request.data.get('confirm_password')
        if raw_password is None:
            raw_password = request.data.get('password')
        if not raw_password or not user.check_password(str(raw_password)):
            return Response(
                {'error': 'Current password verification is required to erase your account.'},
                status=status.HTTP_403_FORBIDDEN
            )

        with transaction.atomic():
            import uuid
            from django.db.models import Q
            original_email = user.email
            erased_email = f'deleted-{uuid.uuid4()}@invalid'

            AuditLog.objects.create(
                user=user,
                action='DPDP_DATA_ERASURE',
                model_name='User',
                object_id=str(user.id),
                ip_address=None,
                changes_json={'reason': 'Customer requested personal data erasure per DPDP Act 2023 Sec 12'}
            )

            # Null all existing IP addresses in audit logs for this user per DPDP compliance
            AuditLog.objects.filter(user=user).update(ip_address=None)

            user.is_active = False
            user.first_name = 'Deactivated'
            user.last_name = 'User'
            user.phone = ''
            user.email = erased_email
            user.save(update_fields=['is_active', 'first_name', 'last_name', 'phone', 'email'])

            CustomerProfile.objects.filter(user=user).update(
                company_name='',
                gst_number='',
                notes='',
            )

            from apps.quotations.models import QuoteRequest, QuoteAttachment
            quote_qs = QuoteRequest.objects.filter(
                Q(user=user) | Q(user__isnull=True, customer_email__iexact=original_email)
            )
            attachments = QuoteAttachment.objects.filter(quote_request__in=quote_qs)
            for attachment in attachments:
                if attachment.file:
                    attachment.file.delete(save=False)
            attachments.delete()
            quote_qs.update(
                customer_name='Deactivated User',
                customer_email=erased_email,
                customer_phone='',
                project_location='[ERASED]',
                additional_notes='',
            )

            from apps.communications.models import ContactEnquiry
            ContactEnquiry.objects.filter(email__iexact=original_email).update(
                name='Deactivated User',
                email=erased_email,
                phone='',
                message='[ERASED]',
            )

            user.addresses.all().delete()

            from apps.orders.models import Cart
            Cart.objects.filter(user=user).delete()

            try:
                from rest_framework_simplejwt.token_blacklist.models import OutstandingToken, BlacklistedToken
                for t in OutstandingToken.objects.filter(user=user):
                    BlacklistedToken.objects.get_or_create(token=t)
            except Exception as e:
                logger.warning("Token blacklisting during DPDP account deletion: %s", str(e))

        response = Response({
            'message': 'Your personal data has been erased and account deactivated in compliance with Section 12 of the DPDP Act, 2023.'
        }, status=status.HTTP_200_OK)
        cookie_domain = getattr(settings, 'SESSION_COOKIE_DOMAIN', None)
        response.delete_cookie('refresh_token', path='/api/v1/auth/', domain=cookie_domain)
        return response

class AddressListCreateView(generics.ListCreateAPIView):
    serializer_class = AddressSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        return Address.objects.filter(user=self.request.user).order_by('-is_default', 'id')

class AddressDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = AddressSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Address.objects.filter(user=self.request.user)

class AdminAnalyticsView(APIView):
    permission_classes = [IsAdminReadOnlyOrWriteRole]

    def get(self, request):
        from apps.orders.models import Order
        from apps.quotations.models import QuoteRequest
        from apps.products.models import Product

        total_orders = Order.objects.count()
        paid_orders = Order.objects.filter(
            payment_status='Paid'
        ).exclude(status__in=['Cancelled', 'Returned', 'Refunded'])
        total_revenue = paid_orders.aggregate(sum=Sum('total_amount'))['sum'] or Decimal('0.00')

        cod_pending_orders = Order.objects.filter(
            payment_status='COD Pending'
        ).exclude(status__in=['Cancelled', 'Returned', 'Refunded'])
        cod_pending_revenue = cod_pending_orders.aggregate(sum=Sum('total_amount'))['sum'] or Decimal('0.00')

        pending_orders = Order.objects.filter(status='Pending').count()
        pending_quotes = QuoteRequest.objects.filter(status__in=['Pending', 'Under Review']).count()
        total_customers = User.objects.filter(role='CUSTOMER').count()
        total_products = Product.objects.filter(is_active=True).count()
        low_stock_products = Product.objects.filter(track_inventory=True, stock_quantity__lte=5).count()

        recent_orders = Order.objects.order_by('-created_at')[:5].values(
            'id', 'order_number', 'total_amount', 'status', 'created_at', 'user__email'
        )
        recent_quotes = QuoteRequest.objects.order_by('-created_at')[:5].values(
            'id', 'quote_number', 'customer_name', 'customer_email', 'status', 'created_at'
        )

        return Response({
            'total_orders': total_orders,
            'total_revenue': str(quantize_money(total_revenue)),
            'cod_pending_revenue': str(quantize_money(cod_pending_revenue)),
            'pending_orders': pending_orders,
            'pending_quotations': pending_quotes,
            'total_customers': total_customers,
            'total_products': total_products,
            'low_stock_products': low_stock_products,
            'recent_orders': list(recent_orders),
            'recent_quotes': list(recent_quotes),
        })


class UserDataExportView(APIView):
    """
    DPDP Act 2023 Section 11 - Right to Access Information About Personal Data:
    Returns a comprehensive JSON dump of the authenticated user's profile, saved
    addresses, orders, quotations, and active cart.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        if not user.is_active:
            return Response({'error': 'Account is inactive.'}, status=status.HTTP_403_FORBIDDEN)

        profile_data = {
            'id': str(user.id),
            'email': user.email,
            'first_name': user.first_name,
            'last_name': user.last_name,
            'phone': user.phone,
            'role': user.role,
            'is_verified': user.is_verified,
            'date_joined': user.date_joined.isoformat() if user.date_joined else None,
        }

        addresses_data = []
        for addr in user.addresses.all():
            addresses_data.append({
                'id': str(addr.id),
                'full_name': addr.full_name,
                'phone': addr.phone,
                'street_line1': addr.street_line1,
                'street_line2': addr.street_line2,
                'city': addr.city,
                'state': addr.state,
                'postal_code': addr.postal_code,
                'is_default': addr.is_default,
            })

        orders_data = []
        for ord_obj in user.orders.all().prefetch_related('items'):
            items_list = []
            for itm in ord_obj.items.all():
                items_list.append({
                    'title': itm.title_snapshot,
                    'sku': itm.sku_snapshot,
                    'quantity': itm.quantity,
                    'unit_price': str(itm.unit_price),
                    'total_price': str(itm.total_price),
                })
            orders_data.append({
                'id': str(ord_obj.id),
                'order_number': ord_obj.order_number,
                'status': ord_obj.status,
                'payment_status': ord_obj.payment_status,
                'total_amount': str(ord_obj.total_amount),
                'created_at': ord_obj.created_at.isoformat() if ord_obj.created_at else None,
                'items': items_list,
            })

        quotes_data = []
        for q in user.quote_requests.all():
            quotes_data.append({
                'id': str(q.id),
                'quote_number': q.quote_number,
                'status': q.status,
                'dimensions_text': q.dimensions_text,
                'project_location': q.project_location,
                'created_at': q.created_at.isoformat() if q.created_at else None,
            })

        cart_data = None
        if hasattr(user, 'cart') and user.cart:
            cart_items = []
            for ci in user.cart.items.all().select_related('product'):
                cart_items.append({
                    'product_title': ci.product.title,
                    'quantity': ci.quantity,
                    'unit_price': str(ci.product.base_price),
                })
            cart_data = {
                'id': str(user.cart.id),
                'items': cart_items,
            }

        return Response({
            'export_format': 'DPDP_ACT_2023_PERSONAL_DATA_EXPORT',
            'exported_at': timezone.now().isoformat(),
            'profile': profile_data,
            'addresses': addresses_data,
            'orders': orders_data,
            'quotations': quotes_data,
            'active_cart': cart_data,
        })

