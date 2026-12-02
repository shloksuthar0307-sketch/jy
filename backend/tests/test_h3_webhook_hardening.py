import hmac
import hashlib
import json
import time
from decimal import Decimal
import pytest
from django.conf import settings
from rest_framework.test import APIClient
from apps.core.models import User, Address
from apps.orders.models import Order
from apps.payments.models import Payment, WebhookDelivery


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def webhook_setup(db):
    user = User.objects.create_user(
        email="customer_h3@example.com",
        password="ValidPassword123!",
        phone="+919876543210"
    )
    order = Order.objects.create(
        user=user,
        order_number="ORD-H3-TEST-001",
        total_amount=Decimal("1500.00"),
        subtotal=Decimal("1500.00"),
        status="Pending",
        payment_status="Pending"
    )
    payment = Payment.objects.create(
        order=order,
        provider="YOUPI_UPI",
        gateway_payment_id="pay_h3_test_123",
        amount=Decimal("1500.00"),
        currency="INR",
        status="INITIATED",
        settlement_state="UNSETTLED",
        reconciliation_status="PENDING"
    )
    secret = "a" * 32
    return {
        "user": user,
        "order": order,
        "payment": payment,
        "secret": secret
    }


def make_v2_headers(body_bytes, secret, timestamp=None, event="RECONCILED", delivery_id=None):
    if timestamp is None:
        timestamp = str(int(time.time() * 1000))
    v2_content = f"{timestamp}.".encode("utf-8") + body_bytes
    sig_v2 = hmac.new(secret.encode("utf-8"), v2_content, hashlib.sha256).hexdigest()
    headers = {
        "HTTP_X_GATEWAY_EVENT": event,
        "HTTP_X_GATEWAY_SIGNATURE_V2": f"sha256={sig_v2}",
        "HTTP_X_GATEWAY_TIMESTAMP": timestamp,
    }
    if delivery_id:
        headers["HTTP_X_GATEWAY_DELIVERY_ID"] = delivery_id
    return headers


def test_reject_v1_only_signature(api_client, webhook_setup, monkeypatch):
    """V1-only webhook request must be rejected (only V2 signatures accepted)."""
    monkeypatch.setattr(settings, "YOUPI_WEBHOOK_SECRET", webhook_setup["secret"])
    order = webhook_setup["order"]

    payload = {
        "event": "RECONCILED",
        "orderId": order.order_number,
        "paymentId": "pay_h3_test_123",
        "amount": "1500.00",
        "settlementState": "RECONCILED",
        "utr": "UTR123456"
    }
    body_bytes = json.dumps(payload).encode("utf-8")
    sig_v1 = hmac.new(webhook_setup["secret"].encode("utf-8"), body_bytes, hashlib.sha256).hexdigest()

    # Send only V1 signature header
    headers = {
        "HTTP_X_GATEWAY_EVENT": "RECONCILED",
        "HTTP_X_GATEWAY_SIGNATURE": f"sha256={sig_v1}",
    }

    response = api_client.post(
        "/api/v1/payments/youpipg/webhook/",
        data=body_bytes,
        content_type="application/json",
        **headers
    )
    assert response.status_code == 400
    assert "Invalid signature" in response.data.get("error", "")


def test_reject_mismatched_amount_marks_tampering(api_client, webhook_setup, monkeypatch):
    """Mismatched amount in payload must reject (400) and mark payment as TAMPERING_DETECTED."""
    monkeypatch.setattr(settings, "YOUPI_WEBHOOK_SECRET", webhook_setup["secret"])
    order = webhook_setup["order"]
    payment = webhook_setup["payment"]

    payload = {
        "event": "RECONCILED",
        "orderId": order.order_number,
        "paymentId": "pay_h3_test_123",
        "amount": "500.00",  # Mismatch (order is 1500.00)
        "settlementState": "RECONCILED",
        "utr": "UTR123456"
    }
    body_bytes = json.dumps(payload).encode("utf-8")
    headers = make_v2_headers(body_bytes, webhook_setup["secret"])

    response = api_client.post(
        "/api/v1/payments/youpipg/webhook/",
        data=body_bytes,
        content_type="application/json",
        **headers
    )
    assert response.status_code == 400
    payment.refresh_from_db()
    assert payment.status == "FAILED"
    assert payment.settlement_state == "TAMPERING_DETECTED"
    assert payment.reconciliation_status == "FAILED"


def test_reject_missing_amount_marks_tampering(api_client, webhook_setup, monkeypatch):
    """Missing amount in payload must reject (400) and mark payment as TAMPERING_DETECTED."""
    monkeypatch.setattr(settings, "YOUPI_WEBHOOK_SECRET", webhook_setup["secret"])
    order = webhook_setup["order"]
    payment = webhook_setup["payment"]

    payload = {
        "event": "RECONCILED",
        "orderId": order.order_number,
        "paymentId": "pay_h3_test_123",
        # amount missing
        "settlementState": "RECONCILED",
        "utr": "UTR123456"
    }
    body_bytes = json.dumps(payload).encode("utf-8")
    headers = make_v2_headers(body_bytes, webhook_setup["secret"])

    response = api_client.post(
        "/api/v1/payments/youpipg/webhook/",
        data=body_bytes,
        content_type="application/json",
        **headers
    )
    assert response.status_code == 400
    payment.refresh_from_db()
    assert payment.status == "FAILED"
    assert payment.settlement_state == "TAMPERING_DETECTED"


def test_terminal_state_guard_ignores_failure_after_success(api_client, webhook_setup, monkeypatch):
    """Once payment is SUCCESS, subsequent FAILED webhook events must be ignored."""
    monkeypatch.setattr(settings, "YOUPI_WEBHOOK_SECRET", webhook_setup["secret"])
    order = webhook_setup["order"]
    payment = webhook_setup["payment"]
    payment.status = "SUCCESS"
    payment.settlement_state = "RECONCILED"
    payment.reconciliation_status = "RECONCILED"
    payment.save()

    payload = {
        "event": "FAILED",
        "orderId": order.order_number,
        "paymentId": "pay_h3_test_123",
        "amount": "1500.00",
        "reason": "Late timeout after success"
    }
    body_bytes = json.dumps(payload).encode("utf-8")
    headers = make_v2_headers(body_bytes, webhook_setup["secret"], event="FAILED")

    response = api_client.post(
        "/api/v1/payments/youpipg/webhook/",
        data=body_bytes,
        content_type="application/json",
        **headers
    )
    assert response.status_code == 200
    payment.refresh_from_db()
    assert payment.status == "SUCCESS"
    assert payment.settlement_state == "RECONCILED"


def test_reconciled_on_cancelled_order_sets_manual_review(api_client, webhook_setup, monkeypatch):
    """RECONCILED event on a Cancelled order must not mark order Paid; sets payment to MANUAL_REVIEW."""
    monkeypatch.setattr(settings, "YOUPI_WEBHOOK_SECRET", webhook_setup["secret"])
    order = webhook_setup["order"]
    payment = webhook_setup["payment"]
    order.status = "Cancelled"
    order.save()

    payload = {
        "event": "RECONCILED",
        "orderId": order.order_number,
        "paymentId": "pay_h3_test_123",
        "amount": "1500.00",
        "settlementState": "RECONCILED",
        "utr": "UTR123456"
    }
    body_bytes = json.dumps(payload).encode("utf-8")
    headers = make_v2_headers(body_bytes, webhook_setup["secret"])

    response = api_client.post(
        "/api/v1/payments/youpipg/webhook/",
        data=body_bytes,
        content_type="application/json",
        **headers
    )
    assert response.status_code == 200
    order.refresh_from_db()
    payment.refresh_from_db()
    assert order.status == "Cancelled"
    assert order.payment_status != "Paid"
    assert payment.settlement_state == "MANUAL_REVIEW"
    assert payment.reconciliation_status == "MANUAL_REVIEW"
