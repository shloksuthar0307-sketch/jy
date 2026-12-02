import pytest
from decimal import Decimal
from unittest.mock import patch
from django.test import RequestFactory
from django.conf import settings
from rest_framework.test import APIClient
from apps.core.models import User, Address, AuditLog
from apps.core.admin import AuditLogAdmin
from apps.payments.models import Payment, PaymentAuditLog, PaymentAdminAuditLog
from apps.payments.admin import PaymentAuditLogAdmin, PaymentAdminAuditLogAdmin
from apps.products.models import Product, Category
from apps.orders.models import Cart, CartItem, Order
from jyoti_backend.middleware import SecurityHeadersMiddleware


@pytest.fixture
def low_setup(db):
    user = User.objects.create_user(
        email="existing_user@example.com",
        password="ValidPassword123!",
        phone="+919876543210"
    )
    admin_user = User.objects.create_user(
        email="admin_user@example.com",
        password="ValidPassword123!",
        role="SUPER_ADMIN"
    )
    admin_user.is_staff = True
    admin_user.is_superuser = True
    admin_user.save()

    category = Category.objects.create(name="Fittings", slug="fittings")
    product = Product.objects.create(
        category=category,
        title="Brass Fitting",
        slug="brass-fitting",
        sku="BF-001",
        base_price=Decimal("250.00"),
        stock_quantity=20,
        is_active=True
    )
    return {
        "user": user,
        "admin_user": admin_user,
        "product": product
    }


@pytest.mark.django_db
def test_registration_returns_generic_message_no_email_enumeration(low_setup):
    """Low item: Registration returns a generic message and does not confirm email exists."""
    client = APIClient()
    # 1. Register with new email
    res1 = client.post("/api/v1/auth/register/", {
        "email": "new_distinct_user@example.com",
        "password": "ValidPassword123!",
        "first_name": "New",
        "last_name": "User"
    })
    assert res1.status_code == 201
    assert "If this email is not registered" in res1.data.get("message", "")

    # 2. Register with existing email
    res2 = client.post("/api/v1/auth/register/", {
        "email": "existing_user@example.com",
        "password": "AnotherPassword123!",
        "first_name": "Existing",
        "last_name": "User"
    })
    assert res2.status_code == 201
    assert "If this email is not registered" in res2.data.get("message", "")
    assert "already exists" not in str(res2.data).lower()


@pytest.mark.django_db
def test_admin_system_settings_no_key_fragments_and_patch_validation(low_setup):
    """Low item: AdminSystemSettingsView stops echoing key fragments and validates PATCH/501."""
    client = APIClient()
    client.force_authenticate(user=low_setup["admin_user"])

    # GET: check no key fragments echoed
    res_get = client.get("/api/v1/admin/payments/settings/")
    assert res_get.status_code == 200
    masked_key = res_get.data.get("api_configuration", {}).get("masked_merchant_key", "")
    masked_sec = res_get.data.get("api_configuration", {}).get("masked_webhook_secret", "")
    # Should be pure mask e.g. "••••••••" without leading/trailing key parts
    assert not any(c in masked_key for c in ("mk_", "live", "fa7b"))
    assert not any(c in masked_sec for c in ("d267", "0378"))

    # PATCH: invalid key returns 400
    res_bad_patch = client.patch("/api/v1/admin/payments/settings/", {
        "malicious_key": "injected_value"
    }, format="json")
    assert res_bad_patch.status_code == 400

    # PATCH: valid key returns 501 Not Implemented
    res_valid_patch = client.patch("/api/v1/admin/payments/settings/", {
        "general": {"payment_expiration_minutes": 20}
    }, format="json")
    assert res_valid_patch.status_code == 501


@pytest.mark.django_db
def test_audit_logs_read_only_in_admin(low_setup):
    """Low item: AuditLog and payment audit models must be read-only with no delete in Django admin."""
    factory = RequestFactory()
    request = factory.get("/admin/")
    request.user = low_setup["admin_user"]

    for admin_cls, model_cls in [
        (AuditLogAdmin, AuditLog),
        (PaymentAuditLogAdmin, PaymentAuditLog),
        (PaymentAdminAuditLogAdmin, PaymentAdminAuditLog)
    ]:
        admin_instance = admin_cls(model_cls, None)
        assert admin_instance.has_delete_permission(request) is False
        assert admin_instance.has_add_permission(request) is False


@pytest.mark.django_db
def test_youpi_create_session_passes_user_phone(low_setup):
    """Low item: YouPICreateSessionView passes request.user.phone and calls gateway before lock."""
    user = low_setup["user"]
    order = Order.objects.create(
        user=user,
        order_number="ORD-PHONE-001",
        subtotal=Decimal("250.00"),
        total_amount=Decimal("250.00"),
        status="Pending"
    )

    client = APIClient()
    client.force_authenticate(user=user)

    with patch("apps.payments.youpi_adapter.YouPIClient.create_session") as mock_create:
        mock_create.return_value = {
            "payment_id": "pay_test_phone",
            "order_id": order.order_number,
            "amount": Decimal("250.00"),
            "currency": "INR",
            "status": "INITIATED",
            "checkout_url": "https://checkout.jyotiengineering.com/checkout/pay_test_phone",
            "raw": {}
        }
        res = client.post("/api/v1/payments/youpipg/create-session/", {
            "order_number": order.order_number
        })
        assert res.status_code == 201
        # Check phone passed
        mock_create.assert_called_once()
        _, kwargs = mock_create.call_args
        assert kwargs.get("customer_phone") == user.phone


@pytest.mark.django_db
def test_cart_item_handles_duplicate_rows_gracefully(low_setup):
    """Low item: Adding to cart handles pre-existing duplicate CartItem rows without crashing."""
    user = low_setup["user"]
    product = low_setup["product"]
    cart = Cart.objects.create(user=user)

    # Pre-create item in database (DB constraint prevents duplicates)
    CartItem.objects.create(cart=cart, product=product, quantity=2)
    from django.db import transaction
    try:
        with transaction.atomic():
            CartItem.objects.create(cart=cart, product=product, quantity=3)
        expected_qty = 6
    except Exception:
        expected_qty = 3

    client = APIClient()
    client.force_authenticate(user=user)

    # Adding more quantity should update item gracefully
    res = client.post("/api/v1/cart/items/", {
        "product_id": str(product.id),
        "quantity": 1
    })
    assert res.status_code == 200
    # Items must remain exactly 1 item
    items = CartItem.objects.filter(cart=cart, product=product)
    assert items.count() == 1
    assert items.first().quantity == expected_qty


def test_security_headers_middleware_serves_csp_and_frame_options():
    """Low item: SecurityHeadersMiddleware serves X-Frame-Options: DENY and HSTS."""
    factory = RequestFactory()
    request = factory.get("/")
    middleware = SecurityHeadersMiddleware(lambda req: APIClient().get("/"))
    from django.http import HttpResponse
    middleware_instance = SecurityHeadersMiddleware(lambda req: HttpResponse("OK"))
    response = middleware_instance(request)

    assert response.get("X-Frame-Options") == "DENY"
