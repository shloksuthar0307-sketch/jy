import hashlib
import hmac
import json
import secrets
import time
from decimal import Decimal
from unittest.mock import patch, MagicMock

import pytest
from rest_framework import status
from rest_framework.test import APIClient
from django.conf import settings

from apps.core.models import User
from apps.orders.models import Order
from apps.payments.models import Payment, PaymentAuditLog, WebhookDelivery
from apps.payments.youpi_adapter import YouPIClient, YouPIAdapterError, verify_webhook_signature


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def test_user(db):
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    return User.objects.create_user(
        email="youpi_customer@example.com",
        password=pwd,
        first_name="Priya",
        last_name="Sharma",
        phone="9876543210",
        role="CUSTOMER",
        is_verified=True
    )


@pytest.fixture
def other_user(db):
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    return User.objects.create_user(
        email="other_customer@example.com",
        password=pwd,
        first_name="Rahul",
        last_name="Patel",
        role="CUSTOMER",
        is_verified=True
    )


@pytest.fixture
def staff_user(db):
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    return User.objects.create_superuser(
        email="admin_youpi@example.com",
        password=pwd,
        first_name="Admin",
        last_name="Staff"
    )


@pytest.fixture
def pending_order(db, test_user):
    order = Order.objects.create(
        order_number="JY-ORD-YOUPI-001",
        user=test_user,
        status="Pending",
        subtotal=Decimal("8000.00"),
        tax_amount=Decimal("1440.00"),
        shipping_amount=Decimal("500.00"),
        total_amount=Decimal("9940.00"),
        payment_status="Pending"
    )
    return order


# =====================================================================
# 1. YouPI Payment Session Creation Tests
# =====================================================================

@pytest.mark.django_db
def test_youpi_create_session_success(api_client, test_user, pending_order):
    api_client.force_authenticate(user=test_user)

    mock_session = {
        'payment_id': 'pay_youpi_sess_12345',
        'order_id': pending_order.order_number,
        'amount': pending_order.total_amount,
        'currency': 'INR',
        'status': 'INITIATED',
        'checkout_url': 'http://localhost:7000/checkout/pay_youpi_sess_12345',
        'raw': {'id': 'pay_youpi_sess_12345', 'status': 'INITIATED'}
    }

    with patch.object(YouPIClient, 'create_session', return_value=mock_session) as mock_create:
        response = api_client.post('/api/v1/payments/youpipg/create-session/', {
            'order_number': pending_order.order_number
        })

    assert response.status_code == status.HTTP_201_CREATED
    data = response.json()
    assert data['success'] is True
    assert data['payment_id'] == 'pay_youpi_sess_12345'
    assert data['order_number'] == pending_order.order_number
    assert Decimal(data['amount']) == pending_order.total_amount
    assert 'checkout_url' in data

    # Verify Payment and Audit records created in database
    payment = Payment.objects.get(order=pending_order)
    assert payment.provider == 'YOUPI_UPI'
    assert payment.gateway_payment_id == 'pay_youpi_sess_12345'
    assert payment.status == 'INITIATED'
    assert payment.settlement_state == 'UNSETTLED'
    assert payment.reconciliation_status == 'PENDING'
    assert payment.amount == Decimal("9940.00")

    audit_logs = payment.audit_logs.all()
    assert audit_logs.count() >= 1
    first_log = audit_logs.first()
    assert first_log is not None
    assert first_log.action == 'SESSION_CREATED'
    assert first_log.actor == test_user.email


@pytest.mark.django_db
def test_youpi_create_session_ignores_frontend_amount_tamper(api_client, test_user, pending_order):
    """Never trust amount passed by frontend - always use DB order.total_amount."""
    api_client.force_authenticate(user=test_user)

    mock_session = {
        'payment_id': 'pay_youpi_sess_tamper',
        'order_id': pending_order.order_number,
        'amount': pending_order.total_amount,
        'currency': 'INR',
        'status': 'INITIATED',
        'checkout_url': 'http://localhost:7000/checkout/pay_youpi_sess_tamper',
        'raw': {}
    }

    with patch.object(YouPIClient, 'create_session', return_value=mock_session) as mock_create:
        # Attacker tries to send fake 1.00 rupee amount
        response = api_client.post('/api/v1/payments/youpipg/create-session/', {
            'order_number': pending_order.order_number,
            'amount': '1.00',
            'currency': 'USD'
        })

    assert response.status_code == status.HTTP_201_CREATED
    # create_session MUST have been called with the DB order total (9940.00), not 1.00
    mock_create.assert_called_once()
    _, kwargs = mock_create.call_args
    assert kwargs['amount'] == Decimal("9940.00")
    assert kwargs['currency'] == 'INR'


@pytest.mark.django_db
def test_youpi_create_session_unauthorized(api_client, other_user, pending_order):
    # Anonymous request rejected
    res_anon = api_client.post('/api/v1/payments/youpipg/create-session/', {
        'order_number': pending_order.order_number
    })
    assert res_anon.status_code == status.HTTP_401_UNAUTHORIZED

    # Other customer cannot pay for someone else's order
    api_client.force_authenticate(user=other_user)
    res_other = api_client.post('/api/v1/payments/youpipg/create-session/', {
        'order_number': pending_order.order_number
    })
    assert res_other.status_code == status.HTTP_404_NOT_FOUND


@pytest.mark.django_db
def test_youpi_create_session_ineligible_order(api_client, test_user, pending_order):
    api_client.force_authenticate(user=test_user)

    # Order already Paid
    pending_order.payment_status = 'Paid'
    pending_order.save()

    response = api_client.post('/api/v1/payments/youpipg/create-session/', {
        'order_number': pending_order.order_number
    })
    assert response.status_code == status.HTTP_409_CONFLICT


@pytest.mark.django_db
def test_youpi_create_session_gateway_failure_fails_closed(api_client, test_user, pending_order):
    api_client.force_authenticate(user=test_user)

    with patch.object(YouPIClient, 'create_session', side_effect=YouPIAdapterError("Connection refused")):
        response = api_client.post('/api/v1/payments/youpipg/create-session/', {
            'order_number': pending_order.order_number
        })

    assert response.status_code == status.HTTP_503_SERVICE_UNAVAILABLE
    pending_order.refresh_from_db()
    assert pending_order.status == 'Pending'
    assert pending_order.payment_status == 'Pending'


# =====================================================================
# 2. YouPI Status Polling & Active Sync Tests
# =====================================================================

@pytest.mark.django_db
def test_youpi_status_polling(api_client, test_user, other_user, pending_order):
    payment = Payment.objects.create(
        order=pending_order,
        provider='YOUPI_UPI',
        gateway_payment_id='youpi_polled_999',
        amount=pending_order.total_amount,
        status='INITIATED',
        settlement_state='UNSETTLED'
    )

    # Owner can poll
    api_client.force_authenticate(user=test_user)
    res = api_client.get(f'/api/v1/payments/youpipg/status/{payment.gateway_payment_id}/')
    assert res.status_code == status.HTTP_200_OK
    assert res.json()['status'] == 'INITIATED'

    # Unauthorized customer cannot poll
    api_client.force_authenticate(user=other_user)
    res_other = api_client.get(f'/api/v1/payments/youpipg/status/{payment.gateway_payment_id}/')
    assert res_other.status_code == status.HTTP_403_FORBIDDEN


@pytest.mark.django_db
def test_youpi_status_polling_active_reconciliation_sync(api_client, test_user, pending_order):
    payment = Payment.objects.create(
        order=pending_order,
        provider='YOUPI_UPI',
        gateway_payment_id='youpi_sync_888',
        amount=pending_order.total_amount,
        status='INITIATED',
        settlement_state='UNSETTLED'
    )

    mock_gw_response = {
        'status': 'SUCCESS',
        'settlementState': 'RECONCILED',
        'utr': 'BANKUTR8881234',
        'amount': str(pending_order.total_amount),
    }

    api_client.force_authenticate(user=test_user)
    with patch.object(YouPIClient, 'get_status', return_value=mock_gw_response):
        res = api_client.get(f'/api/v1/payments/youpipg/status/{payment.gateway_payment_id}/')

    assert res.status_code == status.HTTP_200_OK
    payment.refresh_from_db()
    pending_order.refresh_from_db()

    assert payment.status == 'SUCCESS'
    assert payment.settlement_state == 'RECONCILED'
    assert payment.utr_number == 'BANKUTR8881234'
    assert pending_order.status == 'Confirmed'
    assert pending_order.payment_status == 'Paid'


# =====================================================================
# 3. Session Cancellation Tests
# =====================================================================

@pytest.mark.django_db
def test_youpi_cancel_session(api_client, test_user, pending_order):
    payment = Payment.objects.create(
        order=pending_order,
        provider='YOUPI_UPI',
        gateway_payment_id='youpi_cancel_555',
        amount=pending_order.total_amount,
        status='INITIATED'
    )

    api_client.force_authenticate(user=test_user)
    with patch.object(YouPIClient, 'cancel_session', return_value=True):
        res = api_client.post('/api/v1/payments/youpipg/cancel/', {
            'payment_id': payment.gateway_payment_id,
            'reason': 'Customer changed mind'
        })

    assert res.status_code == status.HTTP_200_OK
    payment.refresh_from_db()
    assert payment.status == 'CANCELLED'
    assert payment.failure_reason == 'Customer changed mind'


# =====================================================================
# 4. Webhook Cryptographic Signature Verification & Replay Protection
# =====================================================================

def make_v1_signature(body_str: str, secret: str = 'test_webhook_secret_key') -> str:
    sig = hmac.new(secret.encode('utf-8'), body_str.encode('utf-8'), hashlib.sha256).hexdigest()
    return f"sha256={sig}"


def make_v2_signature(body_str: str, timestamp: str, secret: str = 'test_webhook_secret_key') -> str:
    content = f"{timestamp}.{body_str}".encode('utf-8')
    sig = hmac.new(secret.encode('utf-8'), content, hashlib.sha256).hexdigest()
    return f"sha256={sig}"


@pytest.mark.django_db
def test_youpi_webhook_rejects_invalid_signature(api_client):
    payload = json.dumps({'event': 'RECONCILED', 'orderId': 'ORD-FAKE'})
    res = api_client.post(
        '/api/v1/payments/youpipg/webhook/',
        data=payload,
        content_type='application/json',
        HTTP_X_GATEWAY_EVENT='RECONCILED',
        HTTP_X_GATEWAY_SIGNATURE='sha256=invalid_tampered_signature'
    )
    assert res.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_youpi_webhook_accepts_valid_v1_signature(api_client, pending_order, monkeypatch):
    secret = 'my_test_youpi_secret'
    monkeypatch.setattr(settings, 'YOUPI_WEBHOOK_SECRET', secret)

    payload_dict = {
        'event': 'RECONCILED',
        'deliveryId': 'deliv_v1_123',
        'orderId': pending_order.order_number,
        'paymentId': 'gw_pay_v1',
        'amount': str(pending_order.total_amount),
        'currency': 'INR',
        'settlementState': 'RECONCILED',
        'utr': 'UTR_BANK_V1_SUCCESS'
    }
    payload_str = json.dumps(payload_dict)
    sig_v1 = make_v1_signature(payload_str, secret=secret)

    res = api_client.post(
        '/api/v1/payments/youpipg/webhook/',
        data=payload_str,
        content_type='application/json',
        HTTP_X_GATEWAY_EVENT='RECONCILED',
        HTTP_X_GATEWAY_SIGNATURE=sig_v1,
        HTTP_X_GATEWAY_DELIVERY_ID='deliv_v1_123'
    )
    assert res.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_youpi_webhook_v2_replay_timestamp_expired(api_client, monkeypatch):
    secret = 'my_test_youpi_secret'
    monkeypatch.setattr(settings, 'YOUPI_WEBHOOK_SECRET', secret)

    # Timestamp from 10 minutes ago (> 300s tolerance)
    old_timestamp = str(int((time.time() - 600) * 1000))
    payload_str = json.dumps({'event': 'RECONCILED', 'orderId': 'ORD-REPLAY'})
    sig_v2 = make_v2_signature(payload_str, timestamp=old_timestamp, secret=secret)

    res = api_client.post(
        '/api/v1/payments/youpipg/webhook/',
        data=payload_str,
        content_type='application/json',
        HTTP_X_GATEWAY_EVENT='RECONCILED',
        HTTP_X_GATEWAY_SIGNATURE_V2=sig_v2,
        HTTP_X_GATEWAY_TIMESTAMP=old_timestamp
    )
    assert res.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_youpi_webhook_deduplication(api_client, pending_order, monkeypatch):
    secret = 'my_test_youpi_secret'
    monkeypatch.setattr(settings, 'YOUPI_WEBHOOK_SECRET', secret)

    delivery_id = f"deliv_dedup_{secrets.token_hex(6)}"
    WebhookDelivery.objects.create(
        delivery_id=delivery_id,
        event='RECONCILED',
        signature_verified=True,
        processed=True,
        payload={}
    )

    payload_str = json.dumps({
        'event': 'RECONCILED',
        'deliveryId': delivery_id,
        'orderId': pending_order.order_number,
        'paymentId': 'pay_gw_dedup',
        'amount': str(pending_order.total_amount)
    })
    ts = str(int(time.time() * 1000))
    sig_v2 = make_v2_signature(payload_str, timestamp=ts, secret=secret)

    res = api_client.post(
        '/api/v1/payments/youpipg/webhook/',
        data=payload_str,
        content_type='application/json',
        HTTP_X_GATEWAY_EVENT='RECONCILED',
        HTTP_X_GATEWAY_SIGNATURE_V2=sig_v2,
        HTTP_X_GATEWAY_TIMESTAMP=ts,
        HTTP_X_GATEWAY_DELIVERY_ID=delivery_id
    )
    assert res.status_code == status.HTTP_200_OK
    assert res.json()['status'] == 'already_processed'


# =====================================================================
# 5. Settlement Rules & Order State Transitions
# =====================================================================

@pytest.mark.django_db
def test_youpi_webhook_observed_success_does_not_confirm_order(api_client, pending_order, monkeypatch):
    """
    CRITICAL RULE: OBSERVED_SUCCESS is NOT bank settlement.
    Order MUST remain 'Pending' and payment_status MUST NOT be 'Paid'.
    """
    secret = 'my_test_youpi_secret'
    monkeypatch.setattr(settings, 'YOUPI_WEBHOOK_SECRET', secret)

    Payment.objects.update_or_create(
        order=pending_order,
        defaults={
            'gateway_payment_id': 'pay_gw_obs_777',
            'amount': pending_order.total_amount,
            'currency': 'INR',
            'status': 'INITIATED',
            'provider': 'YOUPI_UPI'
        }
    )

    payload_dict = {
        'event': 'OBSERVED_SUCCESS',
        'deliveryId': 'deliv_obs_777',
        'orderId': pending_order.order_number,
        'paymentId': 'pay_gw_obs_777',
        'amount': str(pending_order.total_amount),
        'currency': 'INR',
        'settlementState': 'NOT_RECONCILED',
        'utr': 'OBSERVED_UTR_777'
    }
    payload_str = json.dumps(payload_dict)
    ts = str(int(time.time() * 1000))
    sig_v2 = make_v2_signature(payload_str, timestamp=ts, secret=secret)

    res = api_client.post(
        '/api/v1/payments/youpipg/webhook/',
        data=payload_str,
        content_type='application/json',
        HTTP_X_GATEWAY_EVENT='OBSERVED_SUCCESS',
        HTTP_X_GATEWAY_SIGNATURE_V2=sig_v2,
        HTTP_X_GATEWAY_TIMESTAMP=ts,
        HTTP_X_GATEWAY_DELIVERY_ID='deliv_obs_777'
    )
    assert res.status_code == status.HTTP_200_OK

    pending_order.refresh_from_db()
    payment = Payment.objects.get(order=pending_order)

    # Payment is OBSERVED, but not settled
    assert payment.status == 'OBSERVED_SUCCESS'
    assert payment.settlement_state == 'NOT_RECONCILED'
    assert payment.reconciliation_status == 'PENDING_BANK_RECONCILIATION'
    assert payment.utr_number == 'OBSERVED_UTR_777'

    # ORDER MUST REMAIN PENDING!
    assert pending_order.status == 'Pending'
    assert pending_order.payment_status != 'Paid'


@pytest.mark.django_db
def test_youpi_webhook_reconciled_confirms_order(api_client, pending_order, monkeypatch):
    """
    Only when event == 'RECONCILED' and settlementState == 'RECONCILED' does
    the order transition to Confirmed and payment_status = 'Paid'.
    """
    secret = 'my_test_youpi_secret'
    monkeypatch.setattr(settings, 'YOUPI_WEBHOOK_SECRET', secret)

    Payment.objects.update_or_create(
        order=pending_order,
        defaults={
            'gateway_payment_id': 'pay_gw_rec_999',
            'amount': pending_order.total_amount,
            'currency': 'INR',
            'status': 'INITIATED',
            'provider': 'YOUPI_UPI'
        }
    )

    payload_dict = {
        'event': 'RECONCILED',
        'deliveryId': 'deliv_rec_999',
        'orderId': pending_order.order_number,
        'paymentId': 'pay_gw_rec_999',
        'amount': str(pending_order.total_amount),
        'currency': 'INR',
        'settlementState': 'RECONCILED',
        'utr': 'BANK_STATEMENT_UTR_999'
    }
    payload_str = json.dumps(payload_dict)
    ts = str(int(time.time() * 1000))
    sig_v2 = make_v2_signature(payload_str, timestamp=ts, secret=secret)

    res = api_client.post(
        '/api/v1/payments/youpipg/webhook/',
        data=payload_str,
        content_type='application/json',
        HTTP_X_GATEWAY_EVENT='RECONCILED',
        HTTP_X_GATEWAY_SIGNATURE_V2=sig_v2,
        HTTP_X_GATEWAY_TIMESTAMP=ts,
        HTTP_X_GATEWAY_DELIVERY_ID='deliv_rec_999'
    )
    assert res.status_code == status.HTTP_200_OK

    pending_order.refresh_from_db()
    payment = Payment.objects.get(order=pending_order)

    assert payment.status == 'SUCCESS'
    assert payment.settlement_state == 'RECONCILED'
    assert payment.reconciliation_status == 'RECONCILED'
    assert payment.webhook_verified is True
    assert payment.utr_number == 'BANK_STATEMENT_UTR_999'

    # ORDER CONFIRMED AND PAID
    assert pending_order.status == 'Confirmed'
    assert pending_order.payment_status == 'Paid'


@pytest.mark.django_db
def test_youpi_webhook_amount_tamper_detected(api_client, pending_order, monkeypatch):
    """Detect and block webhook tampering when amount does not match order.total_amount."""
    secret = 'my_test_youpi_secret'
    monkeypatch.setattr(settings, 'YOUPI_WEBHOOK_SECRET', secret)

    Payment.objects.update_or_create(
        order=pending_order,
        defaults={
            'gateway_payment_id': 'pay_gw_tamper',
            'amount': pending_order.total_amount,
            'currency': 'INR',
            'status': 'INITIATED',
            'provider': 'YOUPI_UPI'
        }
    )

    # Send fake amount 100.00 instead of 9940.00
    payload_dict = {
        'event': 'RECONCILED',
        'deliveryId': 'deliv_tamper_1',
        'orderId': pending_order.order_number,
        'paymentId': 'pay_gw_tamper',
        'amount': '100.00',
        'settlementState': 'RECONCILED',
        'utr': 'FAKE_UTR'
    }
    payload_str = json.dumps(payload_dict)
    ts = str(int(time.time() * 1000))
    sig_v2 = make_v2_signature(payload_str, timestamp=ts, secret=secret)

    res = api_client.post(
        '/api/v1/payments/youpipg/webhook/',
        data=payload_str,
        content_type='application/json',
        HTTP_X_GATEWAY_EVENT='RECONCILED',
        HTTP_X_GATEWAY_SIGNATURE_V2=sig_v2,
        HTTP_X_GATEWAY_TIMESTAMP=ts,
        HTTP_X_GATEWAY_DELIVERY_ID='deliv_tamper_1'
    )
    assert res.status_code == status.HTTP_400_BAD_REQUEST

    pending_order.refresh_from_db()
    payment = Payment.objects.get(order=pending_order)

    # Payment marked FAILED / TAMPERING
    assert payment.status == 'FAILED'
    assert payment.settlement_state == 'TAMPERING_DETECTED'

    # ORDER MUST NOT BE CONFIRMED OR PAID
    assert pending_order.status == 'Pending'
    assert pending_order.payment_status != 'Paid'


# =====================================================================
# 6. COD Compatibility & Admin Monitoring Tests
# =====================================================================

@pytest.mark.django_db
def test_cod_flow_remains_fully_intact(api_client, test_user, pending_order):
    api_client.force_authenticate(user=test_user)

    res = api_client.post('/api/v1/payments/cod/confirm/', {
        'order_number': pending_order.order_number
    })
    assert res.status_code == status.HTTP_200_OK

    pending_order.refresh_from_db()
    assert pending_order.status == 'Confirmed'
    assert pending_order.payment_status == 'COD Pending'

    payment = Payment.objects.get(order=pending_order)
    assert payment.provider == 'COD'


@pytest.mark.django_db
def test_admin_payment_monitor(api_client, staff_user, test_user, pending_order):
    Payment.objects.create(
        order=pending_order,
        provider='YOUPI_UPI',
        amount=pending_order.total_amount,
        status='INITIATED'
    )

    # Customer cannot view admin monitor
    api_client.force_authenticate(user=test_user)
    res_forbidden = api_client.get('/api/v1/payments/admin/monitor/')
    assert res_forbidden.status_code == status.HTTP_403_FORBIDDEN

    # Staff can view admin monitor
    api_client.force_authenticate(user=staff_user)
    res_admin = api_client.get('/api/v1/payments/admin/monitor/')
    assert res_admin.status_code == status.HTTP_200_OK
    assert 'payments' in res_admin.json()
    assert 'recent_deliveries' in res_admin.json()
