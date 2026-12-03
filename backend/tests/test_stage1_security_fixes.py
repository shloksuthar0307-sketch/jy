import csv
import hmac
import hashlib
import io
import json
import secrets
import time
from decimal import Decimal
from unittest.mock import patch

import pytest
from django.conf import settings
from django.http import JsonResponse
from django.test import override_settings
from django_otp.plugins.otp_static.models import StaticDevice
from rest_framework import status
from rest_framework.test import APIClient

from apps.core.models import CustomerProfile, User
from apps.core.throttling import axes_lockout_response
from apps.orders.models import Cart, CartItem, Order
from apps.payments.models import Payment, RefundRecord, WebhookDelivery
from apps.payments.youpi_adapter import YouPIClient
from apps.products.models import Category, Product
from apps.quotations.models import QuoteRequest
from jyoti_backend.middleware import get_current_user_id


def _make_v2_headers(body_bytes, secret, event="RECONCILED", delivery_id=None):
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


# =====================================================================
# AUD-007: CSV Formula Injection (CWE-1236)
# =====================================================================

@pytest.mark.django_db
def test_aud007_csv_exports_neutralize_formula_injection():
    admin = User.objects.create_superuser(
        email="csv_admin@example.com",
        password="AdminPassword123!",
        role="SUPER_ADMIN",
    )
    evil_user = User.objects.create_user(
        email="csv_victim@example.com",
        password="UserPassword123!",
        first_name="=CMD|'/C calc'!A0",
        last_name="+SUM(1,1)",
    )
    order = Order.objects.create(
        order_number="ORD-CSV-001",
        user=evil_user,
        subtotal=Decimal("1000.00"),
        total_amount=Decimal("1000.00"),
        status="Confirmed",
        payment_status="Paid",
    )
    payment = Payment.objects.create(
        order=order,
        provider="YOUPI_UPI",
        gateway_payment_id="pay_csv_001",
        amount=Decimal("1000.00"),
        status="SUCCESS",
        settlement_state="RECONCILED",
        reconciliation_status="RECONCILED",
        utr_number="@HYPERLINK(\"http://evil\",\"click\")",
    )
    RefundRecord.objects.create(
        payment=payment,
        order=order,
        amount=Decimal("100.00"),
        reason="-1+1+cmd|' /C calc'!A0",
        refund_reference="\t=IMPORTXML()",
        status="REQUESTED",
        requested_by=admin,
    )

    client = APIClient()
    client.force_authenticate(user=admin)

    tx_resp = client.get("/api/v1/admin/payments/transactions/?export=csv")
    assert tx_resp.status_code == status.HTTP_200_OK
    tx_rows = list(csv.reader(io.StringIO(tx_resp.content.decode("utf-8"))))
    assert len(tx_rows) == 2
    assert tx_rows[1][2].startswith("'=CMD")
    assert tx_rows[1][7].startswith("'@HYPERLINK")

    rep_tx_resp = client.get("/api/v1/admin/payments/reports/?type=daily&export=csv")
    assert rep_tx_resp.status_code == status.HTTP_200_OK
    rep_tx_rows = list(csv.reader(io.StringIO(rep_tx_resp.content.decode("utf-8"))))
    assert rep_tx_rows[1][7].startswith("'@HYPERLINK")

    rep_ref_resp = client.get("/api/v1/admin/payments/reports/?type=refund&export=csv")
    assert rep_ref_resp.status_code == status.HTTP_200_OK
    rep_ref_rows = list(csv.reader(io.StringIO(rep_ref_resp.content.decode("utf-8"))))
    assert rep_ref_rows[1][5].startswith("'\t=IMPORTXML")
    assert rep_ref_rows[1][6].startswith("'-1+1")


# =====================================================================
# AUD-008: django-axes Response & Lockout Parameters
# =====================================================================

def test_aud008_axes_lockout_response_and_parameters(rf):
    req = rf.post("/api/v1/auth/login/")
    resp = axes_lockout_response(req, credentials={"username": "victim@example.com"})
    assert isinstance(resp, JsonResponse)
    assert resp.status_code == 429
    # Must already be rendered so .content does not raise ContentNotRenderedError
    payload = json.loads(resp.content.decode("utf-8"))
    assert "locked" in payload["error"].lower()
    assert settings.AXES_LOCKOUT_PARAMETERS == [["username", "ip_address"]]


# =====================================================================
# AUD-012: Payment State Machine Downgrade, Poll-Sync & Refund Gap
# =====================================================================

@pytest.mark.django_db
def test_aud012_webhook_and_retry_block_downgrade_after_success_or_refunded(monkeypatch):
    secret = "s" * 32
    monkeypatch.setattr(settings, "YOUPI_WEBHOOK_SECRET", secret)

    user = User.objects.create_user(email="aud012@example.com", password="Password123!")
    admin = User.objects.create_superuser(email="aud012_admin@example.com", password="Password123!", role="SUPER_ADMIN")
    order = Order.objects.create(
        order_number="ORD-AUD012-1",
        user=user,
        subtotal=Decimal("2000.00"),
        total_amount=Decimal("2000.00"),
        status="Confirmed",
        payment_status="Paid",
    )
    payment = Payment.objects.create(
        order=order,
        provider="YOUPI_UPI",
        gateway_payment_id="pay_aud012_1",
        amount=Decimal("2000.00"),
        status="SUCCESS",
        settlement_state="RECONCILED",
        reconciliation_status="RECONCILED",
    )

    client = APIClient()
    for evt, settle in [("OBSERVED_SUCCESS", "NOT_RECONCILED"), ("MANUAL_REVIEW", "UNSETTLED")]:
        payload = {
            "event": evt,
            "deliveryId": f"deliv_{evt}_{secrets.token_hex(4)}",
            "orderId": order.order_number,
            "paymentId": payment.gateway_payment_id,
            "amount": "2000.00",
            "settlementState": settle,
        }
        raw = json.dumps(payload).encode("utf-8")
        res = client.post(
            "/api/v1/payments/youpipg/webhook/",
            data=raw,
            content_type="application/json",
            **_make_v2_headers(raw, secret, event=evt, delivery_id=payload["deliveryId"]),
        )
        assert res.status_code == 200
        assert res.json()["status"] == "ignored"
        payment.refresh_from_db()
        assert payment.status == "SUCCESS"
        assert payment.settlement_state == "RECONCILED"

    # Also test REFUNDED cannot be downgraded via webhook or admin webhook retry
    payment.status = "REFUNDED"
    payment.save()
    delivery = WebhookDelivery.objects.create(
        delivery_id=f"deliv_retry_{secrets.token_hex(4)}",
        event="OBSERVED_SUCCESS",
        order_id=order.order_number,
        payment_id=payment.gateway_payment_id,
        signature_verified=True,
        processed=False,
        payload={
            "event": "OBSERVED_SUCCESS",
            "orderId": order.order_number,
            "paymentId": payment.gateway_payment_id,
            "amount": "2000.00",
            "settlementState": "NOT_RECONCILED",
        },
    )
    client.force_authenticate(user=admin)
    retry_res = client.post(f"/api/v1/admin/payments/webhooks/{delivery.delivery_id}/retry/", {"reason": "test"})
    assert retry_res.status_code == 200
    payment.refresh_from_db()
    assert payment.status == "REFUNDED"


@pytest.mark.django_db
def test_aud012_poll_sync_checks_cancelled_order_and_amount():
    user = User.objects.create_user(email="poll012@example.com", password="Password123!")
    client = APIClient()
    client.force_authenticate(user=user)

    # 1. Cancelled order must NOT be marked Paid during poll-sync
    cancelled_order = Order.objects.create(
        order_number="ORD-POLL-CANCEL",
        user=user,
        subtotal=Decimal("1500.00"),
        total_amount=Decimal("1500.00"),
        status="Cancelled",
        payment_status="Pending",
    )
    p1 = Payment.objects.create(
        order=cancelled_order,
        provider="YOUPI_UPI",
        gateway_payment_id="pay_poll_cancel",
        amount=Decimal("1500.00"),
        status="INITIATED",
    )
    with patch.object(
        YouPIClient,
        "get_status",
        return_value={"status": "SUCCESS", "settlementState": "RECONCILED", "utr": "UTR_CANCEL", "amount": "1500.00"},
    ):
        res1 = client.get(f"/api/v1/payments/youpipg/status/{p1.gateway_payment_id}/")
    assert res1.status_code == 200
    cancelled_order.refresh_from_db()
    p1.refresh_from_db()
    assert cancelled_order.payment_status != "Paid"
    assert p1.reconciliation_status == "MANUAL_REVIEW"

    # 2. Mismatched or missing gateway amount must flag TAMPERING_DETECTED
    pending_order = Order.objects.create(
        order_number="ORD-POLL-TAMPER",
        user=user,
        subtotal=Decimal("1500.00"),
        total_amount=Decimal("1500.00"),
        status="Pending",
        payment_status="Pending",
    )
    p2 = Payment.objects.create(
        order=pending_order,
        provider="YOUPI_UPI",
        gateway_payment_id="pay_poll_tamper",
        amount=Decimal("1500.00"),
        status="INITIATED",
    )
    with patch.object(
        YouPIClient,
        "get_status",
        return_value={"status": "SUCCESS", "settlementState": "RECONCILED", "utr": "UTR_BAD", "amount": "1.00"},
    ):
        res2 = client.get(f"/api/v1/payments/youpipg/status/{p2.gateway_payment_id}/")
    assert res2.status_code == 200
    pending_order.refresh_from_db()
    p2.refresh_from_db()
    assert pending_order.status == "Pending"
    assert pending_order.payment_status != "Paid"
    assert p2.status == "FAILED"
    assert p2.settlement_state == "TAMPERING_DETECTED"


@pytest.mark.django_db
def test_aud012_full_refund_transitions_returned_order_to_refunded():
    requester = User.objects.create_user(email="fin1@example.com", password="Password123!", role="FINANCE_ADMIN")
    approver = User.objects.create_user(email="fin2@example.com", password="Password123!", role="FINANCE_ADMIN")
    buyer = User.objects.create_user(email="ret_buyer@example.com", password="Password123!")

    order = Order.objects.create(
        order_number="ORD-RETURNED-01",
        user=buyer,
        subtotal=Decimal("3000.00"),
        total_amount=Decimal("3000.00"),
        status="Returned",
        payment_status="Paid",
    )
    payment = Payment.objects.create(
        order=order,
        provider="YOUPI_UPI",
        gateway_payment_id="pay_returned_01",
        amount=Decimal("3000.00"),
        status="SUCCESS",
        settlement_state="RECONCILED",
        reconciliation_status="RECONCILED",
    )
    refund = RefundRecord.objects.create(
        payment=payment,
        order=order,
        amount=Decimal("3000.00"),
        reason="Damaged mirror returned",
        status="PROCESSING",
        requested_by=requester,
        approved_by=approver,
    )

    client = APIClient()
    client.force_authenticate(user=approver)
    res = client.post(
        f"/api/v1/admin/payments/refunds/{refund.id}/action/",
        {"action": "COMPLETE", "refund_reference": "NEFT-RET-001"},
    )
    assert res.status_code == 200
    order.refresh_from_db()
    payment.refresh_from_db()
    assert payment.status == "REFUNDED"
    assert order.status == "Refunded"
    assert order.payment_status == "Refunded"


# =====================================================================
# AUD-015: REQUIRE_ADMIN_REAUTH Enforcement
# =====================================================================

@pytest.mark.django_db
@override_settings(REQUIRE_ADMIN_REAUTH=True)
def test_aud015_reauth_enforced_across_sensitive_admin_endpoints():
    super_admin = User.objects.create_superuser(
        email="reauth_admin@example.com",
        password="CorrectPassword123!",
        role="SUPER_ADMIN",
    )
    other_admin = User.objects.create_user(
        email="reauth_viewer@example.com",
        password="CorrectPassword123!",
        role="VIEWER",
    )
    buyer = User.objects.create_user(email="reauth_buyer@example.com", password="Password123!")
    order = Order.objects.create(
        order_number="ORD-REAUTH-1",
        user=buyer,
        subtotal=Decimal("1000.00"),
        total_amount=Decimal("1000.00"),
        status="Pending",
    )
    payment = Payment.objects.create(
        order=order,
        provider="YOUPI_UPI",
        gateway_payment_id="pay_reauth_1",
        amount=Decimal("1000.00"),
        status="OBSERVED_SUCCESS",
    )

    client = APIClient()
    client.force_authenticate(user=super_admin)

    # Missing password or empty password must be rejected with 403
    assert client.post(
        f"/api/v1/admin/payments/reconciliation/{payment.id}/reconcile/",
        {"status": "RECONCILED", "settlement_reference": "UTR-1"},
    ).status_code == 403

    assert client.post(
        "/api/v1/admin/payments/upi-qr/",
        {"account_identifier": "biz@icici", "account_name": "Biz", "confirm_password": ""},
    ).status_code == 403

    assert client.patch(
        f"/api/v1/admin/payments/users/{other_admin.id}/",
        {"role": "FINANCE_ADMIN"},
    ).status_code == 403

    # Valid confirm_password succeeds
    ok_res = client.patch(
        f"/api/v1/admin/payments/users/{other_admin.id}/",
        {"role": "FINANCE_ADMIN", "confirm_password": "CorrectPassword123!"},
    )
    assert ok_res.status_code == 200


# =====================================================================
# AUD-016: LoginView merge_guest_cart After Admin MFA
# =====================================================================

@pytest.mark.django_db
def test_aud016_guest_cart_not_merged_before_admin_mfa_succeeds():
    cat = Category.objects.create(name="Mirrors", slug="mirrors-aud016")
    prod = Product.objects.create(
        category=cat,
        title="Arch Mirror",
        slug="arch-mirror-aud016",
        sku="JY-AUD016",
        purchase_mode="buy_now",
        base_price=Decimal("2500.00"),
        track_inventory=True,
        stock_quantity=10,
        is_active=True,
    )
    admin = User.objects.create_superuser(
        email="mfa_cart_admin@example.com",
        password="AdminPassword123!",
        role="SUPER_ADMIN",
    )
    static_dev = StaticDevice.objects.create(user=admin, name="backup", confirmed=True)
    static_dev.token_set.create(token="11223344")

    client = APIClient()
    # Add item as guest
    add_res = client.post("/api/v1/cart/items/", {"product_id": str(prod.id), "quantity": 2})
    assert add_res.status_code == 200

    # Password valid, MFA missing -> 403 and admin has NO cart yet
    no_otp = client.post("/api/v1/auth/login/", {"email": admin.email, "password": "AdminPassword123!"})
    assert no_otp.status_code == 403
    assert Cart.objects.filter(user=admin).exists() is False

    # Password valid + valid OTP -> 200 and guest cart IS merged
    static_dev.throttle_reset(commit=True)
    with_otp = client.post(
        "/api/v1/auth/login/",
        {"email": admin.email, "password": "AdminPassword123!", "otp_token": "11223344"},
    )
    assert with_otp.status_code == 200
    admin_cart = Cart.objects.get(user=admin)
    assert CartItem.objects.filter(cart=admin_cart, product=prod, quantity=2).exists()


# =====================================================================
# AUD-023: DPDP Erasure PII Cleanup & Settings DB Name Removal
# =====================================================================

@pytest.mark.django_db
def test_aud023_dpdp_erasure_anonymizes_profile_and_quotes_and_settings_hides_db_name():
    user = User.objects.create_user(
        email="dpdp_full@example.com",
        password="Password123!",
        first_name="Meera",
        last_name="Shah",
        phone="9876543210",
    )
    profile = CustomerProfile.objects.create(
        user=user,
        company_name="Shah Interiors",
        gst_number="24AAAAA0000A1Z5",
        notes="VIP client notes",
    )
    cat = Category.objects.create(name="Bespoke", slug="bespoke-aud023")
    q_linked = QuoteRequest.objects.create(
        quote_number="QT-AUD023-1",
        user=user,
        customer_name="Meera Shah",
        customer_email="dpdp_full@example.com",
        customer_phone="9876543210",
        category=cat,
        dimensions_text="1200x800",
        project_location="SG Highway, Ahmedabad",
        additional_notes="Private address details",
    )
    q_unlinked = QuoteRequest.objects.create(
        quote_number="QT-AUD023-2",
        user=None,
        customer_name="Meera Shah",
        customer_email="dpdp_full@example.com",
        customer_phone="9876543210",
        category=cat,
        dimensions_text="1000x600",
        project_location="Satellite, Ahmedabad",
        additional_notes="Call before delivery",
    )

    client = APIClient()
    client.force_authenticate(user=user)
    del_res = client.delete("/api/v1/auth/profile/", {"confirm_password": "Password123!"}, format="json")
    assert del_res.status_code == 200

    profile.refresh_from_db()
    assert profile.company_name == ""
    assert profile.gst_number == ""
    assert profile.notes == ""

    for q in (q_linked, q_unlinked):
        q.refresh_from_db()
        assert q.customer_name == "Deactivated User"
        assert q.customer_email.endswith("@invalid")
        assert q.customer_phone == ""
        assert q.project_location == "[ERASED]"
        assert q.additional_notes == ""

    admin = User.objects.create_superuser(email="settings_adm@example.com", password="Password123!", role="SUPER_ADMIN")
    client.force_authenticate(user=admin)
    settings_res = client.get("/api/v1/admin/payments/settings/")
    assert settings_res.status_code == 200
    assert "name" not in settings_res.data["database"]
    assert "engine" in settings_res.data["database"]


# =====================================================================
# AUD-024: RequestIDMiddleware Sanitization & Post-Auth User Context
# =====================================================================

@pytest.mark.django_db
def test_aud024_request_id_validation_and_user_id_context():
    client = APIClient()

    # Malicious CRLF / oversized X-Request-ID is replaced with clean hex UUID
    bad_resp = client.get("/api/v1/products/", HTTP_X_REQUEST_ID="evil\r\nX-Injected: 1")
    assert bad_resp.status_code == 200
    assert "\r" not in bad_resp["X-Request-ID"]
    assert "\n" not in bad_resp["X-Request-ID"]
    assert len(bad_resp["X-Request-ID"]) == 32

    too_long = client.get("/api/v1/products/", HTTP_X_REQUEST_ID="a" * 65)
    assert len(too_long["X-Request-ID"]) == 32

    # JWT-authenticated request populates _user_id_ctx during view and resets afterward
    user = User.objects.create_user(email="ctx_user@example.com", password="Password123!", is_verified=True)
    login_res = client.post("/api/v1/auth/login/", {"email": user.email, "password": "Password123!"})
    assert login_res.status_code == 200
    access = login_res.data["tokens"]["access"]

    seen_user_ids = []
    with patch("apps.core.views.ProfileView.get_object", side_effect=lambda: (seen_user_ids.append(get_current_user_id()), user)[1]):
        prof_res = client.get("/api/v1/auth/profile/", HTTP_AUTHORIZATION=f"Bearer {access}")
    assert prof_res.status_code == 200
    assert seen_user_ids == [str(user.id)]
    # Must be reset after request finishes
    assert get_current_user_id() is None
