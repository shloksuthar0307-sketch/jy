import pytest
from decimal import Decimal
from rest_framework.test import APIClient
from apps.core.models import User
from apps.orders.models import Order
from apps.quotations.models import QuoteRequest, Category
from apps.payments.models import Payment


@pytest.fixture
def viewer_user(db):
    user = User.objects.create_user(
        email="viewer@example.com",
        password="TestPassword123!",
        role="VIEWER"
    )
    user.is_staff = True
    user.save()
    return user


@pytest.fixture
def super_admin_user(db):
    user = User.objects.create_user(
        email="superadmin@example.com",
        password="TestPassword123!",
        role="SUPER_ADMIN"
    )
    user.is_staff = True
    user.save()
    return user


@pytest.mark.django_db
def test_viewer_gets_403_on_write_endpoints(viewer_user):
    """H2: VIEWER role must receive 403 Forbidden on all administrative write endpoints."""
    client = APIClient()
    client.force_authenticate(user=viewer_user)

    # 1. Order status update (POST)
    order = Order.objects.create(
        order_number="JY-TEST-ORD-01",
        user=viewer_user,
        status="Pending",
        subtotal=Decimal("1000.00"),
        total_amount=Decimal("1000.00")
    )
    res1 = client.patch(f"/api/v1/admin/orders/{order.id}/status/", {
        "status": "Confirmed"
    }, format="json")
    assert res1.status_code == 403

    # 2. Mark COD paid (POST)
    Payment.objects.create(
        order=order,
        provider="COD",
        amount=Decimal("1000.00"),
        status="INITIATED"
    )
    res2 = client.post(f"/api/v1/admin/orders/{order.id}/mark-cod-paid/", format="json")
    assert res2.status_code == 403

    # 3. Prepare quotation (POST)
    cat = Category.objects.create(name="Steel Works", slug="steel-works")
    quote = QuoteRequest.objects.create(
        user=viewer_user,
        category=cat,
        customer_name="Test Customer",
        customer_email="test@example.com",
        customer_phone="9876543210",
        dimensions_text="100x200mm",
        status="Under Review"
    )
    res3 = client.post(f"/api/v1/quotes/admin/quotes/{quote.id}/prepare/", {
        "items": [{"title": "Beam", "quantity": 1, "unit_price": "5000.00"}],
        "validity_days": 15
    }, format="json")
    assert res3.status_code == 403

    # 4. YouPI Cancel session (POST)
    Payment.objects.create(
        order=Order.objects.create(
            order_number="JY-TEST-ORD-02",
            user=viewer_user,
            status="Pending",
            subtotal=Decimal("2000.00"),
            total_amount=Decimal("2000.00")
        ),
        provider="YOUPI_UPI",
        gateway_payment_id="pay_test_viewer_cancel",
        amount=Decimal("2000.00"),
        status="INITIATED"
    )
    res4 = client.post("/api/v1/payments/youpipg/cancel/", {
        "payment_id": "pay_test_viewer_cancel",
        "reason": "Admin cancel attempt"
    }, format="json")
    assert res4.status_code == 403


@pytest.mark.django_db
def test_super_admin_can_cancel_orders(super_admin_user):
    """H2: SUPER_ADMIN role must be permitted to cancel/refund orders."""
    client = APIClient()
    client.force_authenticate(user=super_admin_user)

    order = Order.objects.create(
        order_number="JY-SUPER-ORD-01",
        user=super_admin_user,
        status="Pending",
        subtotal=Decimal("5000.00"),
        total_amount=Decimal("5000.00")
    )

    res = client.patch(f"/api/v1/admin/orders/{order.id}/status/", {
        "status": "Cancelled"
    }, format="json")
    assert res.status_code == 200
    order.refresh_from_db()
    assert order.status == "Cancelled"
