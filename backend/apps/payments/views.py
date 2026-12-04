import hashlib
import json
import logging
import uuid
from decimal import Decimal
from django.conf import settings
from django.core.cache import cache
from django.db import IntegrityError, transaction
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import permissions, status

from apps.orders.models import Order
from apps.core.throttling import CartThrottle
from .models import Payment, PaymentAuditLog, WebhookDelivery
from .permissions import IsAdminViewerOrHigher
from .serializers import (
    CODConfirmSerializer,
    YouPICreateSessionSerializer,
    YouPICancelSessionSerializer,
    PaymentDetailSerializer,
    WebhookDeliverySerializer
)
from .youpi_adapter import YouPIClient, YouPIAdapterError, verify_webhook_signature
from .sanitizer import sanitize_log_text
from .reconciliation import (
    TERMINAL_PAYMENT_STATUSES,
    apply_reconciled_settlement,
    verify_gateway_amount_and_payment_id,
)

logger = logging.getLogger('security')


class CODConfirmView(APIView):
    """
    Confirms an order for Cash on Delivery (COD).
    Restricted to authenticated customers and rate-limited.
    """
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [CartThrottle]

    def post(self, request):
        serializer = CODConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order_number = serializer.validated_data['order_number']

        with transaction.atomic():
            try:
                order = Order.objects.select_for_update().get(order_number=order_number, user=request.user)
            except Order.DoesNotExist:
                return Response({'error': 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)

            if order.total_amount <= Decimal('0.00'):
                return Response(
                    {'error': 'Order amount must be greater than zero.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if order.status != 'Pending' or order.payment_status == 'Paid':
                return Response(
                    {'error': f"Order cannot be confirmed for COD in current state (status='{order.status}', payment_status='{order.payment_status}')."},
                    status=status.HTTP_409_CONFLICT
                )

            existing_payment = Payment.objects.filter(order=order).first()
            if existing_payment:
                if existing_payment.provider == 'YOUPI_UPI':
                    if existing_payment.status in ('INITIATED', 'OBSERVED_SUCCESS', 'PENDING_VERIFICATION', 'SUCCESS'):
                        return Response(
                            {'error': f"Cannot switch payment method to COD: an existing {existing_payment.provider} payment is in status '{existing_payment.status}'."},
                            status=status.HTTP_409_CONFLICT
                        )
                    if existing_payment.status not in ('CANCELLED', 'FAILED', 'EXPIRED'):
                        return Response(
                            {'error': f"Cannot switch payment method to COD from status '{existing_payment.status}'."},
                            status=status.HTTP_409_CONFLICT
                        )
                elif existing_payment.status in ('OBSERVED_SUCCESS', 'PENDING_VERIFICATION', 'SUCCESS'):
                    return Response(
                        {'error': f"Order has already been paid or payment is in progress (status='{existing_payment.status}')."},
                        status=status.HTTP_409_CONFLICT
                    )
                elif existing_payment.provider != 'COD':
                    return Response(
                        {'error': f"Cannot switch payment method to COD: an existing {existing_payment.provider} payment exists."},
                        status=status.HTTP_409_CONFLICT
                    )

            payment, created = Payment.objects.update_or_create(
                order=order,
                defaults={
                    'provider': 'COD',
                    'gateway_payment_id': '',
                    'provider_order_id': '',
                    'failure_reason': '',
                    'amount': order.total_amount,
                    'currency': 'INR',
                    'status': 'INITIATED',
                    'settlement_state': 'UNSETTLED',
                    'reconciliation_status': 'PENDING'
                }
            )

            order.transition_to('Confirmed')
            order.payment_status = 'COD Pending'
            order.save()

            payment.log_audit(
                action='COD_CONFIRMED',
                from_status='INITIATED',
                to_status='INITIATED',
                actor=request.user.email,
                notes='Customer selected Cash on Delivery.'
            )

        return Response({
            'message': 'Cash on Delivery selected. Order placed successfully.',
            'order_number': order.order_number,
            'order_status': order.status,
            'payment_status': order.payment_status
        })


class YouPICreateSessionView(APIView):
    """
    Initiates a YouPI UPI payment session for a pending customer order.
    Amount is calculated strictly by Django's pricing engine, never trusted from frontend.
    """
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [CartThrottle]

    def post(self, request):
        serializer = YouPICreateSessionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order_number = serializer.validated_data['order_number']
        idempotency_key = serializer.validated_data.get('idempotency_key') or f"youpi_{order_number}_{uuid.uuid4().hex[:12]}"

        try:
            order = Order.objects.get(order_number=order_number, user=request.user)
        except Order.DoesNotExist:
            return Response({'error': 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)

        if order.total_amount <= Decimal('0.00'):
            return Response(
                {'error': 'Order amount must be greater than zero.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if order.status != 'Pending' or order.payment_status == 'Paid':
            return Response(
                {'error': f"Order is not eligible for payment (status='{order.status}', payment_status='{order.payment_status}')."},
                status=status.HTTP_409_CONFLICT
            )

        if hasattr(order, 'payment') and order.payment.status == 'SUCCESS':
            return Response(
                {'error': 'Order has already been paid and settled.'},
                status=status.HTTP_409_CONFLICT
            )

        lock_key = f"youpi_session_lock:{order.order_number}"
        lock_token = uuid.uuid4().hex
        if not cache.add(lock_key, lock_token, timeout=15):
            return Response(
                {'error': 'Payment session creation is already in progress. Please wait a moment.'},
                status=status.HTTP_409_CONFLICT
            )

        try:
            existing_payment = Payment.objects.filter(order=order).first()
            if existing_payment:
                if existing_payment.status in ('OBSERVED_SUCCESS', 'PENDING_VERIFICATION', 'SUCCESS'):
                    return Response(
                        {'error': f"Order payment is already in status '{existing_payment.status}'."},
                        status=status.HTTP_409_CONFLICT
                    )
                existing_checkout_url = ''
                if isinstance(existing_payment.raw_response, dict):
                    existing_checkout_url = (
                        existing_payment.raw_response.get('checkoutUrl')
                        or existing_payment.raw_response.get('checkout_url')
                        or ''
                    )
                if (
                    existing_payment.provider == 'YOUPI_UPI'
                    and existing_payment.status == 'INITIATED'
                    and existing_payment.gateway_payment_id
                    and existing_checkout_url
                ):
                    return Response({
                        'success': True,
                        'payment_id': existing_payment.gateway_payment_id,
                        'order_number': order.order_number,
                        'amount': str(order.total_amount),
                        'currency': 'INR',
                        'checkout_url': existing_checkout_url,
                        'status': 'INITIATED',
                    }, status=status.HTTP_200_OK)

            # Invoke YouPI-PG Gateway Client BEFORE database select_for_update lock
            client = YouPIClient()
            customer_name = f"{request.user.first_name} {request.user.last_name}".strip() or request.user.email
            customer_email = request.user.email
            customer_phone = request.user.phone or ''

            try:
                session_data = client.create_session(
                    order_id=order.order_number,
                    amount=order.total_amount,
                    currency='INR',
                    customer_name=customer_name,
                    customer_email=customer_email,
                    customer_phone=customer_phone,
                    idempotency_key=idempotency_key
                )
            except YouPIAdapterError as err:
                safe_err = sanitize_log_text(str(err))
                logger.error(f"YouPI session creation failed for order {order_number}: {safe_err}")
                return Response(
                    {'error': 'Payment service is temporarily unavailable. Please try again or choose Cash on Delivery.'},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE
                )

            with transaction.atomic():
                locked_order = Order.objects.select_for_update().get(id=order.id)
                if locked_order.status != 'Pending' or locked_order.payment_status == 'Paid':
                    return Response(
                        {'error': f"Order state changed (status='{locked_order.status}', payment_status='{locked_order.payment_status}')."},
                        status=status.HTTP_409_CONFLICT
                    )

                if hasattr(locked_order, 'payment') and locked_order.payment.status in ('OBSERVED_SUCCESS', 'PENDING_VERIFICATION', 'SUCCESS'):
                    return Response(
                        {'error': f"Order payment status changed (status='{locked_order.payment.status}')."},
                        status=status.HTTP_409_CONFLICT
                    )

                raw_payload = dict(session_data.get('raw') or {})
                if session_data.get('checkout_url'):
                    raw_payload.setdefault('checkoutUrl', session_data['checkout_url'])

                payment, created = Payment.objects.update_or_create(
                    order=locked_order,
                    defaults={
                        'provider': 'YOUPI_UPI',
                        'gateway_payment_id': session_data['payment_id'],
                        'provider_order_id': session_data['order_id'],
                        'amount': locked_order.total_amount,
                        'currency': 'INR',
                        'status': 'INITIATED',
                        'settlement_state': 'UNSETTLED',
                        'reconciliation_status': 'PENDING',
                        'idempotency_key': idempotency_key,
                        'raw_response': raw_payload
                    }
                )

                payment.log_audit(
                    action='SESSION_CREATED',
                    from_status='NONE' if created else payment.status,
                    to_status='INITIATED',
                    actor=request.user.email,
                    notes=f"Created YouPI session {session_data['payment_id']} on {client.base_url}"
                )

            return Response({
                'success': True,
                'payment_id': session_data['payment_id'],
                'order_number': locked_order.order_number,
                'amount': str(locked_order.total_amount),
                'currency': 'INR',
                'checkout_url': session_data['checkout_url'],
                'status': 'INITIATED'
            }, status=status.HTTP_201_CREATED)
        finally:
            if cache.get(lock_key) == lock_token:
                cache.delete(lock_key)


class YouPIStatusView(APIView):
    """
    Checks the status of an active or recent payment session.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, payment_id):
        try:
            payment = Payment.objects.select_related('order').get(gateway_payment_id=payment_id)
        except Payment.DoesNotExist:
            try:
                payment = Payment.objects.select_related('order').get(id=payment_id)
            except (Payment.DoesNotExist, ValueError):
                return Response({'error': 'Payment not found.'}, status=status.HTTP_404_NOT_FOUND)

        # Ensure user owns this order unless authorized staff/admin role
        is_admin_user = request.user.is_superuser or getattr(request.user, 'role', '') in (
            'STAFF', 'ADMIN', 'SUPER_ADMIN', 'PAYMENT_ADMIN', 'FINANCE_ADMIN', 'SUPPORT_ADMIN', 'VIEWER'
        )
        if not is_admin_user and payment.order.user != request.user:
            return Response({'error': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)

        # Proactively check gateway if payment is still unsettled and client is polling
        if payment.provider == 'YOUPI_UPI' and payment.status in ('INITIATED', 'PENDING_VERIFICATION'):
            client = YouPIClient()
            try:
                gw_status = client.get_status(payment.gateway_payment_id)
                gw_stat = gw_status.get('status')
                gw_settle = gw_status.get('settlementState')
                utr = gw_status.get('utr')

                # Reconciled from bank
                if gw_stat == 'SUCCESS' and gw_settle == 'RECONCILED':
                    with transaction.atomic():
                        order = Order.objects.select_for_update().get(id=payment.order_id)
                        payment = Payment.objects.select_for_update().get(id=payment.id)
                        if payment.status not in TERMINAL_PAYMENT_STATUSES:
                            has_tampering, tamper_reason = verify_gateway_amount_and_payment_id(
                                payment,
                                order,
                                gw_status.get('paymentId'),
                                gw_status.get('amount'),
                                require_payment_id=False,
                            )
                            if has_tampering:
                                safe_reason = sanitize_log_text(tamper_reason)
                                logger.critical(
                                    f"CRITICAL SECURITY ALERT: Poll-sync tampering detected for order {order.order_number}! Reason: {safe_reason}"
                                )
                                payment.status = 'FAILED'
                                payment.settlement_state = 'TAMPERING_DETECTED'
                                payment.reconciliation_status = 'FAILED'
                                payment.failure_reason = tamper_reason
                                payment.save()
                                payment.log_audit(
                                    action='TAMPERING_DETECTED',
                                    to_status='FAILED',
                                    actor='POLL_SYNC',
                                    notes=tamper_reason,
                                )
                            else:
                                apply_reconciled_settlement(
                                    payment,
                                    order,
                                    utr=utr or '',
                                    actor='POLL_SYNC',
                                    audit_action='STATUS_SYNC_RECONCILED',
                                    audit_notes=f"Reconciled via active poll. UTR={utr}",
                                )
                elif gw_stat == 'OBSERVED_SUCCESS':
                    with transaction.atomic():
                        payment = Payment.objects.select_for_update().get(id=payment.id)
                        if payment.status not in TERMINAL_PAYMENT_STATUSES:
                            payment.status = 'OBSERVED_SUCCESS'
                            payment.settlement_state = 'NOT_RECONCILED'
                            payment.reconciliation_status = 'PENDING_BANK_RECONCILIATION'
                            if utr:
                                payment.utr_number = utr
                            payment.save()
                elif gw_stat in ('FAILED', 'EXPIRED', 'CANCELLED'):
                    with transaction.atomic():
                        payment = Payment.objects.select_for_update().get(id=payment.id)
                        if payment.status not in TERMINAL_PAYMENT_STATUSES:
                            payment.status = gw_stat
                            payment.settlement_state = 'FAILED'
                            payment.save()
            except Exception as e:
                logger.debug(f"YouPI polling sync error for {payment.gateway_payment_id}: {e}")

        serializer = PaymentDetailSerializer(payment)
        return Response(serializer.data)


class YouPICancelSessionView(APIView):
    """
    Cancels an active YouPI UPI payment session.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = YouPICancelSessionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order_number = serializer.validated_data.get('order_number')
        payment_id = serializer.validated_data.get('payment_id')
        reason = serializer.validated_data.get('reason') or 'Cancelled by customer'

        with transaction.atomic():
            query = Payment.objects.select_for_update().select_related('order')
            if order_number:
                query = query.filter(order__order_number=order_number)
            if payment_id:
                query = query.filter(gateway_payment_id=payment_id)

            payment = query.first()
            if not payment:
                return Response({'error': 'Payment not found.'}, status=status.HTTP_404_NOT_FOUND)

            # VIEWER cannot cancel payments. Write admin or order owner required.
            if getattr(request.user, 'role', '') == 'VIEWER':
                return Response({'error': 'Forbidden. Viewers cannot cancel payments.'}, status=status.HTTP_403_FORBIDDEN)

            is_write_admin = request.user.is_superuser or getattr(request.user, 'role', '') in (
                'STAFF', 'ADMIN', 'SUPER_ADMIN', 'PAYMENT_ADMIN', 'FINANCE_ADMIN', 'SUPPORT_ADMIN'
            )
            if not is_write_admin and payment.order.user != request.user:
                return Response({'error': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)

            if payment.status in ('OBSERVED_SUCCESS', 'PENDING_VERIFICATION', 'SUCCESS'):
                return Response(
                    {'error': f"Cannot cancel payment session when payment is '{payment.status}'."},
                    status=status.HTTP_409_CONFLICT
                )

            old_status = payment.status
            payment.status = 'CANCELLED'
            payment.failure_reason = reason
            payment.save()

            payment.log_audit(
                action='SESSION_CANCELLED',
                from_status=old_status,
                to_status='CANCELLED',
                actor=request.user.email,
                notes=reason
            )
            gateway_payment_id = payment.gateway_payment_id
            resp_order_number = payment.order.order_number
            resp_status = payment.status

        # Inform gateway after DB transaction commits / lock is released
        if gateway_payment_id:
            client = YouPIClient()
            client.cancel_session(gateway_payment_id, reason=reason)

        return Response({
            'message': 'Payment session cancelled successfully.',
            'order_number': resp_order_number,
            'payment_status': resp_status
        })


class YouPIWebhookView(APIView):
    """
    Receives and cryptographically verifies server-to-server webhook notifications from YouPI-PG.
    Strictly verifies HMAC-SHA256 signature against raw body bytes.
    Enforces replay defense via delivery ID and timestamp freshness.
    Settlement Rule: 'OBSERVED_SUCCESS' does NOT confirm orders. Only 'RECONCILED' confirms.
    """
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def post(self, request):
        event_type = request.headers.get('X-Gateway-Event', '')
        sig_v1 = request.headers.get('X-Gateway-Signature', '')
        sig_v2 = request.headers.get('X-Gateway-Signature-V2', '')
        delivery_id = request.headers.get('X-Gateway-Delivery-Id', '')
        timestamp = request.headers.get('X-Gateway-Timestamp', '')

        raw_body = request.body

        # Security hardening: reject excessively large payloads (max 64KB)
        if len(raw_body) > 65536:
            logger.warning(f"YouPI Webhook rejected: Payload size ({len(raw_body)} bytes) exceeds limit (64KB).")
            return Response({'error': 'Payload too large.'}, status=status.HTTP_400_BAD_REQUEST)

        # 1. Cryptographic HMAC Signature Verification
        is_valid = verify_webhook_signature(
            raw_body=raw_body,
            signature_v1=sig_v1,
            signature_v2=sig_v2,
            timestamp=timestamp
        )

        if not is_valid:
            logger.warning(
                f"YouPI Webhook rejected: Invalid HMAC signature. Event: {event_type}, Delivery: {delivery_id}"
            )
            return Response({'error': 'Invalid signature.'}, status=status.HTTP_400_BAD_REQUEST)

        # 2. Parse payload safely
        try:
            payload = json.loads(raw_body.decode('utf-8'))
            if not isinstance(payload, dict):
                raise ValueError("Payload must be a JSON object.")
        except ValueError:
            logger.warning("YouPI Webhook rejected: Malformed JSON payload.")
            return Response({'error': 'Malformed JSON.'}, status=status.HTTP_400_BAD_REQUEST)

        effective_delivery_id = (
            delivery_id or
            payload.get('deliveryId') or
            hashlib.sha256(f"{timestamp}.".encode('utf-8') + raw_body).hexdigest()
        )

        # 3. Atomic Idempotency Check on Delivery ID + 4. State Machine Transition
        with transaction.atomic():
            try:
                webhook_delivery = WebhookDelivery.objects.select_for_update().get(
                    delivery_id=effective_delivery_id
                )
            except WebhookDelivery.DoesNotExist:
                try:
                    with transaction.atomic():
                        webhook_delivery = WebhookDelivery.objects.create(
                            delivery_id=effective_delivery_id,
                            event=event_type or payload.get('event', 'UNKNOWN'),
                            payment_id=str(payload.get('paymentId', '')),
                            order_id=str(payload.get('orderId', '')),
                            signature_verified=True,
                            payload=payload,
                            processed=False
                        )
                    webhook_delivery = WebhookDelivery.objects.select_for_update().get(id=webhook_delivery.id)
                except IntegrityError:
                    webhook_delivery = WebhookDelivery.objects.select_for_update().get(
                        delivery_id=effective_delivery_id
                    )

            if webhook_delivery.processed:
                logger.info(f"YouPI Webhook duplicate delivery {effective_delivery_id} ignored.")
                return Response({'status': 'already_processed', 'deliveryId': effective_delivery_id}, status=status.HTTP_200_OK)

            order_id = payload.get('orderId')
            payment_id = payload.get('paymentId')
            event = payload.get('event') or event_type
            settlement_state = payload.get('settlementState', 'UNSETTLED')
            utr = payload.get('utr', '')
            payload_amount = payload.get('amount')

            if not order_id:
                return Response({'error': 'Missing orderId'}, status=status.HTTP_400_BAD_REQUEST)

            try:
                order = Order.objects.select_for_update().get(order_number=order_id)
            except Order.DoesNotExist:
                logger.error(f"YouPI Webhook: Order {order_id} not found in database.")
                webhook_delivery.processed = True
                webhook_delivery.save()
                return Response({'error': 'Order not found'}, status=status.HTTP_404_NOT_FOUND)

            try:
                payment = Payment.objects.select_for_update().get(order=order)
            except Payment.DoesNotExist:
                payment = Payment.objects.create(
                    order=order,
                    provider='YOUPI_UPI',
                    amount=order.total_amount,
                    currency='INR',
                    gateway_payment_id=payment_id or '',
                    status='INITIATED'
                )

            # Amount and paymentId verification to detect tampering
            has_tampering, tamper_reason = verify_gateway_amount_and_payment_id(
                payment,
                order,
                payment_id,
                payload_amount,
                require_payment_id=True,
            )

            if has_tampering:
                safe_reason = sanitize_log_text(tamper_reason)
                logger.critical(
                    f"CRITICAL SECURITY ALERT: Webhook tampering detected for order {order_id}! Reason: {safe_reason}"
                )
                payment.status = 'FAILED'
                payment.settlement_state = 'TAMPERING_DETECTED'
                payment.reconciliation_status = 'FAILED'
                payment.failure_reason = tamper_reason
                payment.save()
                payment.log_audit(
                    action='TAMPERING_DETECTED',
                    to_status='FAILED',
                    actor='WEBHOOK_SECURITY',
                    notes=tamper_reason
                )
                webhook_delivery.processed = True
                webhook_delivery.error_message = tamper_reason
                webhook_delivery.save()
                return Response({'error': 'Tampering detected', 'detail': tamper_reason}, status=status.HTTP_400_BAD_REQUEST)

            # Terminal-state guard: once a Payment is SUCCESS or REFUNDED, ignore all incoming state transitions
            if payment.status in TERMINAL_PAYMENT_STATUSES:
                logger.warning(
                    f"Terminal state guard: Ignoring {event} webhook event for payment {payment.id} with status {payment.status}."
                )
                payment.log_audit(
                    action='IGNORED_TERMINAL_EVENT',
                    from_status=payment.status,
                    to_status=payment.status,
                    actor='WEBHOOK',
                    notes=f"Ignored {event} because payment is in terminal state {payment.status}"
                )
                webhook_delivery.processed = True
                webhook_delivery.save()
                return Response({
                    'status': 'ignored',
                    'detail': f"Payment is already in terminal state {payment.status}",
                    'deliveryId': effective_delivery_id
                }, status=status.HTTP_200_OK)

            # Settlement state routing
            if event == 'RECONCILED' and settlement_state == 'RECONCILED':
                outcome = apply_reconciled_settlement(
                    payment,
                    order,
                    utr=utr,
                    actor='WEBHOOK',
                    audit_action='RECONCILED',
                    audit_notes=f"Reconciled and settled by bank statement. UTR={utr}",
                    verify_webhook=True,
                )
                if outcome == 'MANUAL_REVIEW':
                    webhook_delivery.processed = True
                    webhook_delivery.save()
                    return Response({
                        'status': 'flagged_manual_review',
                        'detail': 'Order is cancelled/refunded. Payment flagged for manual review.',
                        'deliveryId': effective_delivery_id
                    }, status=status.HTTP_200_OK)

            elif event == 'OBSERVED_SUCCESS':
                # Observation != Bank settlement
                payment.status = 'OBSERVED_SUCCESS'
                payment.settlement_state = 'NOT_RECONCILED'
                payment.reconciliation_status = 'PENDING_BANK_RECONCILIATION'
                if utr:
                    payment.utr_number = utr
                payment.save()

                payment.log_audit(
                    action='OBSERVED_SUCCESS',
                    to_status='OBSERVED_SUCCESS',
                    actor='WEBHOOK',
                    notes=f"Payment observed via network/SMS. Awaiting bank statement settlement. UTR={utr}"
                )

            elif event in ('FAILED', 'EXPIRED', 'CANCELLED'):
                payment.status = event
                payment.settlement_state = 'FAILED'
                payment.failure_reason = payload.get('reason', f'Gateway marked {event}')
                payment.save()

                payment.log_audit(
                    action=event,
                    to_status=event,
                    actor='WEBHOOK',
                    notes=payment.failure_reason
                )

            elif event == 'MANUAL_REVIEW':
                payment.status = 'PENDING_VERIFICATION'
                payment.settlement_state = 'MANUAL_REVIEW'
                payment.reconciliation_status = 'MANUAL_REVIEW'
                payment.save()

                payment.log_audit(
                    action='MANUAL_REVIEW',
                    to_status='PENDING_VERIFICATION',
                    actor='WEBHOOK',
                    notes=payload.get('reason', 'Requires manual admin verification.')
                )

            webhook_delivery.processed = True
            webhook_delivery.save()

        return Response({
            'status': 'acknowledged',
            'deliveryId': effective_delivery_id,
            'event': event
        }, status=status.HTTP_200_OK)


class PaymentHistoryView(APIView):
    """
    Returns payment history for the authenticated customer.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        payments = Payment.objects.filter(order__user=request.user).select_related('order').prefetch_related('audit_logs')
        serializer = PaymentDetailSerializer(payments, many=True)
        return Response(serializer.data)


class AdminPaymentMonitorView(APIView):
    """
    Administrative monitoring view for payments, settlement states, and webhook deliveries.
    """
    permission_classes = [IsAdminViewerOrHigher]

    def get(self, request):
        provider = request.query_params.get('provider')
        payment_status = request.query_params.get('status')
        settlement_state = request.query_params.get('settlement_state')
        reconciliation_status = request.query_params.get('reconciliation_status')

        payments_qs = Payment.objects.all().select_related('order', 'order__user').prefetch_related('audit_logs')
        if provider:
            payments_qs = payments_qs.filter(provider=provider)
        if payment_status:
            payments_qs = payments_qs.filter(status=payment_status)
        if settlement_state:
            payments_qs = payments_qs.filter(settlement_state=settlement_state)
        if reconciliation_status:
            payments_qs = payments_qs.filter(reconciliation_status=reconciliation_status)

        payments = payments_qs[:50]
        recent_deliveries = WebhookDelivery.objects.all()[:30]

        return Response({
            'payments': PaymentDetailSerializer(payments, many=True).data,
            'recent_deliveries': WebhookDeliverySerializer(recent_deliveries, many=True).data
        })
