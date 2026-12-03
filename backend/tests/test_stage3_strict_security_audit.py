import json
import hmac
import hashlib
import secrets
import time
from decimal import Decimal
from unittest.mock import patch

import pytest
from django.conf import settings
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import IntegrityError
from django.test import override_settings
from django.utils import timezone
from django_otp.plugins.otp_static.models import StaticDevice
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from apps.communications.models import ContactEnquiry
from apps.core.models import CustomerProfile, User
from apps.core.throttling import is_account_locked
from apps.orders.models import Order, OrderItem
from apps.payments.models import GatewayAccountConfig, Payment, PaymentAdminAuditLog, RefundRecord
from apps.payments.youpi_adapter import YouPIClient
from apps.products.models import Category, Product
from apps.quotations.models import Quotation, QuoteAttachment, QuoteRequest


@pytest.fixture(autouse=True)
def clear_cache_between_tests():
    cache.clear()
    yield
    cache.clear()


# =====================================================================
# [SEC-01] Admin MFA Lockout & Superuser Enforcement
# =====================================================================

@pytest.mark.django_db
@override_settings(REQUIRE_ADMIN_MFA=True)
def test_sec01_invalid_admin_otp_increments_lockout_and_triggers_429():
    admin = User.objects.create_user(
        email="sec01_admin@example.com",
        password="AdminPassword123!",
        role="PAYMENT_ADMIN",
    )
    device = StaticDevice.objects.create(user=admin, name="backup", confirmed=True)
    device.token_set.create(token="99887766")

    client = APIClient()
    for i in range(5):
        # Clear DRF rate-throttle key so we specifically exercise lockout threshold=5
        cache.delete("throttle_login_ip_127.0.0.1")
        cache.delete(f"throttle_login_email_{admin.email}")
        res = client.post(
            "/api/v1/auth/login/",
            {"email": admin.email, "password": "AdminPassword123!", "otp_token": f"00000{i}"},
            format="json",
        )
        assert res.status_code == status.HTTP_403_FORBIDDEN

    assert is_account_locked(admin.email) is True

    cache.delete("throttle_login_ip_127.0.0.1")
    cache.delete(f"throttle_login_email_{admin.email}")
    locked_res = client.post(
        "/api/v1/auth/login/",
        {"email": admin.email, "password": "AdminPassword123!", "otp_token": "99887766"},
        format="json",
    )
    assert locked_res.status_code == status.HTTP_429_TOO_MANY_REQUESTS
    assert "locked" in locked_res.data["error"].lower()


@pytest.mark.django_db
@override_settings(REQUIRE_ADMIN_MFA=True)
def test_sec01_superuser_requires_mfa_and_gets_8h_refresh_token():
    su = User.objects.create_user(
        email="sec01_su@example.com",
        password="SuperPassword123!",
        role="CUSTOMER",
    )
    # Force is_superuser=True even if role is CUSTOMER to verify is_superuser check
    User.objects.filter(id=su.id).update(is_superuser=True)
    su.refresh_from_db()

    device = StaticDevice.objects.create(user=su, name="su_backup", confirmed=True)
    device.token_set.create(token="55443322")

    client = APIClient()
    no_otp = client.post(
        "/api/v1/auth/login/",
        {"email": su.email, "password": "SuperPassword123!"},
        format="json",
    )
    assert no_otp.status_code == status.HTTP_403_FORBIDDEN
    assert no_otp.data.get("mfa_required") is True

    ok_res = client.post(
        "/api/v1/auth/login/",
        {"email": su.email, "password": "SuperPassword123!", "otp_token": "55443322"},
        format="json",
    )
    assert ok_res.status_code == status.HTTP_200_OK
    cookie = ok_res.cookies["refresh_token"]
    assert int(cookie["max-age"]) == 8 * 3600
    refresh = RefreshToken(cookie.value)
    assert refresh["exp"] - refresh["iat"] == 8 * 3600


# =====================================================================
# [SEC-02] UPI Account PATCH Re-Auth & URI Encoding
# =====================================================================

@pytest.mark.django_db
@override_settings(REQUIRE_ADMIN_REAUTH=True)
def test_sec02_upi_qr_patch_reauth_post_encoding_and_vpa_validation():
    super_admin = User.objects.create_superuser(
        email="sec02_admin@example.com",
        password="AdminPassword123!",
        role="SUPER_ADMIN",
    )
    client = APIClient()
    client.force_authenticate(user=super_admin)

    # Invalid VPA rejected with 400
    bad_vpa = client.post(
        "/api/v1/admin/payments/upi-qr/",
        {
            "account_identifier": "invalid vpa without at",
            "account_name": "Jyoti Works",
            "confirm_password": "AdminPassword123!",
        },
        format="json",
    )
    assert bad_vpa.status_code == status.HTTP_400_BAD_REQUEST

    # Valid VPA with '&' in account_name is URL-encoded
    good_post = client.post(
        "/api/v1/admin/payments/upi-qr/",
        {
            "account_identifier": "jyoti.eng@icici",
            "account_name": "Jyoti & Sons Engineering",
            "bank_name": "ICICI Bank",
            "is_primary": True,
            "confirm_password": "AdminPassword123!",
        },
        format="json",
    )
    assert good_post.status_code == status.HTTP_201_CREATED
    qr_str = good_post.data["qr_data_string"]
    assert qr_str.startswith("upi://pay?")
    assert "%26" in qr_str
    assert "Jyoti & Sons" not in qr_str

    account_id = good_post.data["id"]

    # PATCH without password -> 403
    no_pw_patch = client.patch(
        f"/api/v1/admin/payments/upi-qr/{account_id}/",
        {"is_active": False},
        format="json",
    )
    assert no_pw_patch.status_code == status.HTTP_403_FORBIDDEN

    # PATCH with wrong password -> 403
    bad_pw_patch = client.patch(
        f"/api/v1/admin/payments/upi-qr/{account_id}/",
        {"is_active": False, "confirm_password": "WrongPassword!"},
        format="json",
    )
    assert bad_pw_patch.status_code == status.HTTP_403_FORBIDDEN

    # PATCH with valid password -> 200
    ok_patch = client.patch(
        f"/api/v1/admin/payments/upi-qr/{account_id}/",
        {"is_active": False, "confirm_password": "AdminPassword123!"},
        format="json",
    )
    assert ok_patch.status_code == status.HTTP_200_OK
    assert GatewayAccountConfig.objects.get(id=account_id).is_active is False


# =====================================================================
# [SEC-03] Strict RBAC Without is_staff Fallback
# =====================================================================

@pytest.mark.django_db
def test_sec03_demoted_is_staff_customer_denied_monitor_and_dashboard():
    demoted = User.objects.create_user(
        email="sec03_demoted@example.com",
        password="UserPassword123!",
        role="CUSTOMER",
    )
    User.objects.filter(id=demoted.id).update(is_staff=True, is_superuser=False, role="CUSTOMER")
    demoted.refresh_from_db()
    assert demoted.is_staff is True
    assert demoted.role == "CUSTOMER"

    client = APIClient()
    client.force_authenticate(user=demoted)

    assert client.get("/api/v1/payments/admin/monitor/").status_code == status.HTTP_403_FORBIDDEN
    assert client.get("/api/v1/admin/payments/dashboard/").status_code == status.HTTP_403_FORBIDDEN


# =====================================================================
# [SEC-04] Audited CSV Exports, Filename Whitelist & Date Validation
# =====================================================================

@pytest.mark.django_db
def test_sec04_csv_export_rbac_audit_whitelist_and_date_validation():
    viewer = User.objects.create_user(
        email="sec04_viewer@example.com",
        password="Password123!",
        role="VIEWER",
    )
    finance = User.objects.create_user(
        email="sec04_finance@example.com",
        password="Password123!",
        role="FINANCE_ADMIN",
    )
    buyer = User.objects.create_user(email="sec04_buyer@example.com", password="Password123!")
    order = Order.objects.create(
        order_number="ORD-SEC04-1",
        user=buyer,
        subtotal=Decimal("1000.00"),
        total_amount=Decimal("1000.00"),
        status="Confirmed",
        payment_status="Paid",
    )
    Payment.objects.create(
        order=order,
        provider="YOUPI_UPI",
        gateway_payment_id="pay_sec04_1",
        amount=Decimal("1000.00"),
        status="SUCCESS",
        settlement_state="RECONCILED",
        reconciliation_status="RECONCILED",
    )

    client = APIClient()

    # VIEWER gets 403 on CSV exports
    client.force_authenticate(user=viewer)
    assert client.get("/api/v1/admin/payments/transactions/?export=csv").status_code == status.HTTP_403_FORBIDDEN
    assert client.get("/api/v1/admin/payments/reports/?type=daily&export=csv").status_code == status.HTTP_403_FORBIDDEN

    # FINANCE_ADMIN export creates PaymentAdminAuditLog(action='EXPORT_CSV')
    client.force_authenticate(user=finance)
    tx_csv = client.get("/api/v1/admin/payments/transactions/?export=csv")
    assert tx_csv.status_code == status.HTTP_200_OK
    tx_audit = PaymentAdminAuditLog.objects.filter(action="EXPORT_CSV", target_resource_id="transactions_csv").first()
    assert tx_audit is not None
    assert tx_audit.new_state["exported_rows"] == 1

    rep_csv = client.get("/api/v1/admin/payments/reports/?type=daily&export=csv")
    assert rep_csv.status_code == status.HTTP_200_OK
    rep_audit = PaymentAdminAuditLog.objects.filter(action="EXPORT_CSV", target_resource_id="daily_report").first()
    assert rep_audit is not None
    assert rep_audit.new_state["exported_rows"] == 1

    # Invalid report_type -> 400
    bad_type = client.get("/api/v1/admin/payments/reports/?type=../../evil&export=csv")
    assert bad_type.status_code == status.HTTP_400_BAD_REQUEST

    # Malformed date_from / date_to -> 400 in refund report and audit logs
    bad_refund_date = client.get("/api/v1/admin/payments/reports/?type=refund&date_from=not-a-date")
    assert bad_refund_date.status_code == status.HTTP_400_BAD_REQUEST

    bad_audit_date = client.get("/api/v1/admin/payments/audit-logs/?date_from=2026-99-99")
    assert bad_audit_date.status_code == status.HTTP_400_BAD_REQUEST


# =====================================================================
# [SEC-05] Quote Acceptance Eligibility Parity
# =====================================================================

@pytest.mark.django_db
def test_sec05_quote_accept_enforces_pending_order_cap_and_email_verification():
    cat = Category.objects.create(name="Mirrors", slug="mirrors-sec05")
    user = User.objects.create_user(
        email="sec05_user@example.com",
        password="Password123!",
        is_verified=False,
    )
    qr = QuoteRequest.objects.create(
        quote_number="JY-QR-SEC05-1",
        user=user,
        customer_name="Sec05 Buyer",
        customer_email=user.email,
        customer_phone="9876543210",
        category=cat,
        dimensions_text="1000x1000mm",
        project_location="Ahmedabad",
        status="Sent to Customer",
    )
    Quotation.objects.create(
        quotation_number="JY-QT-SEC05-1",
        quote_request=qr,
        subtotal=Decimal("5000.00"),
        tax_amount=Decimal("900.00"),
        shipping_amount=Decimal("0.00"),
        total_amount=Decimal("5900.00"),
        valid_until=(timezone.now() + timezone.timedelta(days=7)).date(),
    )

    client = APIClient()
    client.force_authenticate(user=user)

    # Unverified email blocked with 403 when REQUIRE_EMAIL_VERIFICATION=True
    with override_settings(REQUIRE_EMAIL_VERIFICATION=True):
        unverified_res = client.post(f"/api/v1/quotes/my-quotes/{qr.id}/respond/", {"action": "ACCEPT"}, format="json")
        assert unverified_res.status_code == status.HTTP_403_FORBIDDEN

    # Verified user with 3 pending orders blocked with 400
    user.is_verified = True
    user.save(update_fields=["is_verified"])
    for idx in range(3):
        Order.objects.create(
            order_number=f"ORD-SEC05-CAP-{idx}",
            user=user,
            status="Pending",
            subtotal=Decimal("1000.00"),
            total_amount=Decimal("1000.00"),
        )

    cap_res = client.post(f"/api/v1/quotes/my-quotes/{qr.id}/respond/", {"action": "ACCEPT"}, format="json")
    assert cap_res.status_code == status.HTTP_400_BAD_REQUEST


# =====================================================================
# [SEC-06] DPDP Erasure Re-Auth & Complete PII Cleanup
# =====================================================================

@pytest.mark.django_db
def test_sec06_dpdp_delete_requires_password_and_cleans_enquiries_and_attachments(tmp_path, settings):
    settings.MEDIA_ROOT = tmp_path
    user = User.objects.create_user(
        email="sec06_user@example.com",
        password="CorrectPassword123!",
        first_name="Kiran",
        last_name="Patel",
    )
    cat = Category.objects.create(name="Handles", slug="handles-sec06")
    qr = QuoteRequest.objects.create(
        quote_number="JY-QR-SEC06-1",
        user=user,
        customer_name="Kiran Patel",
        customer_email=user.email,
        customer_phone="9876543210",
        category=cat,
        dimensions_text="500mm",
        project_location="Surat",
    )
    att = QuoteAttachment(quote_request=qr, file_name="blueprint.pdf", file_type="application/pdf")
    att.file.save("sec06_blueprint.pdf", SimpleUploadedFile("blueprint.pdf", b"%PDF-1.4 test"), save=True)
    saved_path = att.file.path

    enquiry = ContactEnquiry.objects.create(
        name="Kiran Patel",
        email=user.email,
        phone="9876543210",
        subject="Custom handle inquiry",
        message="Call me at my personal residence.",
    )

    client = APIClient()
    client.force_authenticate(user=user)

    # Missing password -> 403
    assert client.delete("/api/v1/auth/profile/").status_code == status.HTTP_403_FORBIDDEN
    # Wrong password -> 403
    assert client.delete("/api/v1/auth/profile/", {"confirm_password": "Wrong!"}, format="json").status_code == status.HTTP_403_FORBIDDEN

    # Valid password -> 200 and cleans up enquiry & attachment file
    ok_del = client.delete("/api/v1/auth/profile/", {"confirm_password": "CorrectPassword123!"}, format="json")
    assert ok_del.status_code == status.HTTP_200_OK

    enquiry.refresh_from_db()
    assert enquiry.name == "Deactivated User"
    assert enquiry.email.endswith("@invalid")
    assert enquiry.phone == ""
    assert enquiry.message == "[ERASED]"
    assert not QuoteAttachment.objects.filter(id=att.id).exists()
    assert not (tmp_path / saved_path).exists()


# =====================================================================
# [REL-07] COD Fallback After Cancelled/Failed YouPI & Session Reuse
# =====================================================================

@pytest.mark.django_db
def test_rel07_cod_fallback_after_cancelled_or_failed_and_blocks_active():
    user = User.objects.create_user(email="rel07_user@example.com", password="Password123!")
    client = APIClient()
    client.force_authenticate(user=user)

    for idx, p_status in enumerate(("INITIATED", "SUCCESS")):
        ord_obj = Order.objects.create(
            order_number=f"ORD-REL07-BLK-{idx}",
            user=user,
            status="Pending",
            subtotal=Decimal("1000.00"),
            total_amount=Decimal("1000.00"),
        )
        Payment.objects.create(
            order=ord_obj,
            provider="YOUPI_UPI",
            gateway_payment_id=f"pay_blk_{idx}",
            amount=Decimal("1000.00"),
            status=p_status,
        )
        res = client.post("/api/v1/payments/cod/confirm/", {"order_number": ord_obj.order_number}, format="json")
        assert res.status_code == status.HTTP_409_CONFLICT

    for idx, p_status in enumerate(("CANCELLED", "FAILED", "EXPIRED")):
        ord_obj = Order.objects.create(
            order_number=f"ORD-REL07-OK-{idx}",
            user=user,
            status="Pending",
            subtotal=Decimal("1000.00"),
            total_amount=Decimal("1000.00"),
        )
        Payment.objects.create(
            order=ord_obj,
            provider="YOUPI_UPI",
            gateway_payment_id=f"pay_ok_{idx}",
            amount=Decimal("1000.00"),
            status=p_status,
        )
        res = client.post("/api/v1/payments/cod/confirm/", {"order_number": ord_obj.order_number}, format="json")
        assert res.status_code == status.HTTP_200_OK
        ord_obj.refresh_from_db()
        assert ord_obj.status == "Confirmed"
        assert ord_obj.payment_status == "COD Pending"
        assert ord_obj.payment.provider == "COD"

    # Active INITIATED YouPI session is reused instead of overwritten
    reuse_order = Order.objects.create(
        order_number="ORD-REL07-REUSE",
        user=user,
        status="Pending",
        subtotal=Decimal("2000.00"),
        total_amount=Decimal("2000.00"),
    )
    Payment.objects.create(
        order=reuse_order,
        provider="YOUPI_UPI",
        gateway_payment_id="pay_existing_001",
        amount=Decimal("2000.00"),
        status="INITIATED",
        raw_response={"checkoutUrl": "http://localhost:7000/checkout/pay_existing_001"},
    )
    with patch.object(YouPIClient, "create_session") as mock_create:
        reuse_res = client.post(
            "/api/v1/payments/youpipg/create-session/",
            {"order_number": reuse_order.order_number},
            format="json",
        )
    assert reuse_res.status_code == status.HTTP_200_OK
    assert reuse_res.data["payment_id"] == "pay_existing_001"
    mock_create.assert_not_called()


# =====================================================================
# [REL-08] Atomic Stock Restore, Quote Retry File Seek, Refund Consistency, GST Default
# =====================================================================

@pytest.mark.django_db
def test_rel08_atomic_restore_stock_and_quote_retry_preserves_bytes(tmp_path, settings):
    settings.MEDIA_ROOT = tmp_path
    settings.QUOTE_AV_SCAN = False

    user = User.objects.create_user(email="rel08_user@example.com", password="Password123!")
    profile = CustomerProfile.objects.create(user=user)
    assert profile.gst_number == ""

    cat = Category.objects.create(name="Wall Mirrors", slug="wall-mirrors-rel08")
    product = Product.objects.create(
        category=cat,
        title="Bronze Wall Mirror",
        slug="bronze-wall-mirror-rel08",
        sku="JY-REL08-1",
        purchase_mode="buy_now",
        base_price=Decimal("5000.00"),
        track_inventory=True,
        stock_quantity=7,
        is_active=True,
    )
    order = Order.objects.create(
        order_number="ORD-REL08-1",
        user=user,
        status="Pending",
        subtotal=Decimal("10000.00"),
        total_amount=Decimal("10000.00"),
    )
    OrderItem.objects.create(
        order=order,
        product=product,
        title_snapshot=product.title,
        sku_snapshot=product.sku,
        quantity=3,
        unit_price=Decimal("5000.00"),
        total_price=Decimal("15000.00"),
    )
    order.restore_stock()
    product.refresh_from_db()
    assert product.stock_quantity == 10

    # QuoteSubmitView retry loop preserves non-zero file bytes after first IntegrityError
    client = APIClient()
    client.force_authenticate(user=user)
    pdf_bytes = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF"
    uploaded = SimpleUploadedFile("drawing.pdf", pdf_bytes, content_type="application/pdf")

    orig_create = QuoteRequest.objects.create
    call_count = {"n": 0}

    def flaky_create(*args, **kwargs):
        call_count["n"] += 1
        if call_count["n"] == 1:
            raise IntegrityError("Simulated quote_number collision")
        return orig_create(*args, **kwargs)

    with patch.object(QuoteRequest.objects, "create", side_effect=flaky_create):
        res = client.post(
            "/api/v1/quotes/",
            {
                "customer_name": "Rel08 Buyer",
                "customer_email": user.email,
                "customer_phone": "9876543210",
                "category_id": str(cat.id),
                "dimensions_text": "1200x900mm",
                "project_location": "Ahmedabad",
                "attachments": [uploaded],
            },
            format="multipart",
        )
    assert res.status_code == status.HTTP_201_CREATED
    assert call_count["n"] == 2
    saved_att = QuoteAttachment.objects.get(quote_request_id=res.data["id"])
    assert saved_att.file.size == len(pdf_bytes)


@pytest.mark.django_db
def test_rel08_full_refund_transitions_processing_order_to_refunded():
    requester = User.objects.create_user(email="rel08_fin1@example.com", password="Password123!", role="FINANCE_ADMIN")
    approver = User.objects.create_user(email="rel08_fin2@example.com", password="Password123!", role="FINANCE_ADMIN")
    buyer = User.objects.create_user(email="rel08_buyer@example.com", password="Password123!")

    order = Order.objects.create(
        order_number="ORD-REL08-PROC",
        user=buyer,
        status="Processing",
        payment_status="Paid",
        subtotal=Decimal("2500.00"),
        total_amount=Decimal("2500.00"),
    )
    payment = Payment.objects.create(
        order=order,
        provider="YOUPI_UPI",
        gateway_payment_id="pay_rel08_proc",
        amount=Decimal("2500.00"),
        status="SUCCESS",
        settlement_state="RECONCILED",
        reconciliation_status="RECONCILED",
    )
    refund = RefundRecord.objects.create(
        payment=payment,
        order=order,
        amount=Decimal("2500.00"),
        reason="Workshop capacity cancellation",
        status="PROCESSING",
        requested_by=requester,
        approved_by=approver,
    )

    client = APIClient()
    client.force_authenticate(user=approver)
    res = client.post(
        f"/api/v1/admin/payments/refunds/{refund.id}/action/",
        {"action": "COMPLETE", "refund_reference": "NEFT-PROC-99"},
        format="json",
    )
    assert res.status_code == status.HTTP_200_OK
    order.refresh_from_db()
    payment.refresh_from_db()
    assert payment.status == "REFUNDED"
    assert order.status == "Refunded"
    assert order.payment_status == "Refunded"


# =====================================================================
# [PERF-10] Eliminate Admin N+1 Query Explosions
# =====================================================================

@pytest.mark.django_db
def test_perf10_analytics_and_customer_payments_query_budgets(django_assert_max_num_queries):
    admin = User.objects.create_superuser(
        email="perf10_admin@example.com",
        password="Password123!",
        role="SUPER_ADMIN",
    )

    for idx in range(15):
        buyer = User.objects.create_user(email=f"perf_buyer_{idx}@example.com", password="Password123!")
        ord_obj = Order.objects.create(
            order_number=f"ORD-PERF-{idx}",
            user=buyer,
            status="Confirmed",
            payment_status="Paid",
            subtotal=Decimal("1000.00"),
            total_amount=Decimal("1000.00"),
        )
        Payment.objects.create(
            order=ord_obj,
            provider="YOUPI_UPI" if idx % 2 == 0 else "COD",
            gateway_payment_id=f"pay_perf_{idx}",
            amount=Decimal("1000.00"),
            status="SUCCESS" if idx % 3 != 0 else "FAILED",
            settlement_state="RECONCILED" if idx % 3 != 0 else "FAILED",
            reconciliation_status="RECONCILED" if idx % 3 != 0 else "FAILED",
        )

    client = APIClient()
    client.force_authenticate(user=admin)

    with django_assert_max_num_queries(10):
        analytics_res = client.get("/api/v1/admin/payments/analytics/")
    assert analytics_res.status_code == status.HTTP_200_OK
    assert len(analytics_res.data["daily_series"]) == 30
    assert len(analytics_res.data["weekly_revenue"]) == 8
    assert len(analytics_res.data["monthly_revenue"]) == 6

    with django_assert_max_num_queries(5):
        customers_res = client.get("/api/v1/admin/payments/customers/")
    assert customers_res.status_code == status.HTTP_200_OK
    assert customers_res.data["count"] == 15


# =====================================================================
# [REL-09] ClamAV INSTREAM Scanner Wiring & Fail-Closed Behavior
# =====================================================================

@pytest.mark.django_db
def test_rel09_clamav_instream_scanner_clean_infected_and_unreachable(settings):
    from apps.quotations.views import clamav_scan_file, scan_file_for_viruses
    from rest_framework.exceptions import ValidationError as DRFValidationError

    class FakeSocket:
        def __init__(self, reply: bytes):
            self.sent = bytearray()
            self._reply = reply
            self._returned = False

        def settimeout(self, _timeout):
            pass

        def sendall(self, data: bytes):
            self.sent.extend(data)

        def recv(self, _bufsize: int) -> bytes:
            if self._returned:
                return b""
            self._returned = True
            return self._reply

        def __enter__(self):
            return self

        def __exit__(self, exc_type, exc, tb):
            return False

    settings.QUOTE_AV_SCAN = True
    settings.AV_SCANNER_FUNCTION = "apps.quotations.views.clamav_scan_file"

    clean_pdf = SimpleUploadedFile("clean.pdf", b"%PDF-1.4 hello world", content_type="application/pdf")
    clean_sock = FakeSocket(b"stream: OK\x00")
    with patch("apps.quotations.views.socket.create_connection", return_value=clean_sock):
        scan_file_for_viruses(clean_pdf)
    assert clean_sock.sent.startswith(b"zINSTREAM\x00")
    assert clean_sock.sent.endswith(b"\x00\x00\x00\x00")

    infected_pdf = SimpleUploadedFile("eicar.pdf", b"%PDF-1.4 eicar", content_type="application/pdf")
    infected_sock = FakeSocket(b"stream: Eicar-Test-Signature FOUND\x00")
    with patch("apps.quotations.views.socket.create_connection", return_value=infected_sock):
        with pytest.raises(DRFValidationError, match="failed antivirus inspection"):
            scan_file_for_viruses(infected_pdf)

    # Unreachable clamd fails closed
    with patch("apps.quotations.views.socket.create_connection", side_effect=OSError("Connection refused")):
        with pytest.raises(DRFValidationError, match="unavailable"):
            scan_file_for_viruses(clean_pdf)

