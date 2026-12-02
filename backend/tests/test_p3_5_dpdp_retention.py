import io
from datetime import timedelta
from decimal import Decimal
import pytest
from django.utils import timezone
from django.core.management import call_command
from rest_framework.test import APIClient
from apps.core.models import User, Address, AuditLog
from apps.orders.models import Order, Cart, CartItem
from apps.products.models import Product, Category
from apps.quotations.models import QuoteRequest

@pytest.mark.django_db
def test_dpdp_profile_data_export_endpoint():
    user = User.objects.create_user(
        email="dpdp.user@example.com",
        password="ValidPassword123!",
        first_name="Jyoti",
        last_name="Customer",
        phone="9876543210"
    )
    Address.objects.create(
        user=user,
        full_name="Jyoti Customer",
        phone="9876543210",
        street_line1="123 GIDC Vatva",
        city="Ahmedabad",
        state="Gujarat",
        postal_code="382445"
    )
    cat = Category.objects.create(name="Engineering", slug="engineering")
    product = Product.objects.create(
        title="Flange Mount",
        slug="flange-mount",
        category=cat,
        base_price=Decimal("450.00"),
        stock_quantity=10
    )
    cart = Cart.objects.create(user=user)
    CartItem.objects.create(cart=cart, product=product, quantity=2)

    order = Order.objects.create(
        order_number="JY-ORD-DPDP-1",
        user=user,
        status="Pending",
        subtotal=Decimal("900.00"),
        tax_amount=Decimal("162.00"),
        shipping_amount=Decimal("50.00"),
        total_amount=Decimal("1112.00"),
        payment_status="Pending"
    )

    QuoteRequest.objects.create(
        quote_number="JY-QR-DPDP-1",
        user=user,
        customer_name="Jyoti Customer",
        customer_email="dpdp.user@example.com",
        customer_phone="9876543210",
        category=cat,
        dimensions_text="50mm diameter",
        project_location="Ahmedabad"
    )

    client = APIClient()
    client.force_authenticate(user=user)

    resp = client.get('/api/v1/auth/profile/export/')
    assert resp.status_code == 200
    data = resp.data
    assert data['export_format'] == 'DPDP_ACT_2023_PERSONAL_DATA_EXPORT'
    assert data['profile']['email'] == 'dpdp.user@example.com'
    assert len(data['addresses']) == 1
    assert data['addresses'][0]['city'] == 'Ahmedabad'
    assert len(data['orders']) == 1
    assert data['orders'][0]['order_number'] == 'JY-ORD-DPDP-1'
    assert len(data['quotations']) == 1
    assert data['quotations'][0]['quote_number'] == 'JY-QR-DPDP-1'
    assert data['active_cart'] is not None
    assert len(data['active_cart']['items']) == 1
    assert data['active_cart']['items'][0]['product_title'] == 'Flange Mount'


@pytest.mark.django_db
def test_enforce_retention_management_command():
    now = timezone.now()
    user = User.objects.create_user(email="active@example.com", password="Password123!")

    # 1. Audit logs: old (>90 days) and fresh (<90 days)
    old_log = AuditLog.objects.create(
        user=user,
        action="LOGIN",
        ip_address="198.51.100.1"
    )
    AuditLog.objects.filter(id=old_log.id).update(timestamp=now - timedelta(days=95))

    fresh_log = AuditLog.objects.create(
        user=user,
        action="LOGIN",
        ip_address="203.0.113.5"
    )
    AuditLog.objects.filter(id=fresh_log.id).update(timestamp=now - timedelta(days=10))

    # 2. Carts: old anonymous cart (>30 days), fresh anonymous cart, customer cart
    old_anon_cart = Cart.objects.create(session_key="old_anon_sess")
    Cart.objects.filter(id=old_anon_cart.id).update(updated_at=now - timedelta(days=40))

    fresh_anon_cart = Cart.objects.create(session_key="fresh_anon_sess")
    Cart.objects.filter(id=fresh_anon_cart.id).update(updated_at=now - timedelta(days=5))

    cust_cart = Cart.objects.create(user=user)
    Cart.objects.filter(id=cust_cart.id).update(updated_at=now - timedelta(days=45))

    # 3. Users: old inactive unverified user (>30 days, no orders) vs fresh user
    old_inactive_user = User.objects.create_user(
        email="old.inactive@example.com",
        password="Password123!",
        is_active=False
    )
    User.objects.filter(id=old_inactive_user.id).update(date_joined=now - timedelta(days=35))

    # Run enforce_retention
    out = io.StringIO()
    call_command("enforce_retention", stdout=out)

    # Assertions
    old_log.refresh_from_db()
    fresh_log.refresh_from_db()
    assert old_log.ip_address is None
    assert fresh_log.ip_address == "203.0.113.5"

    assert not Cart.objects.filter(id=old_anon_cart.id).exists()
    assert Cart.objects.filter(id=fresh_anon_cart.id).exists()
    assert Cart.objects.filter(id=cust_cart.id).exists()

    assert not User.objects.filter(id=old_inactive_user.id).exists()
    assert User.objects.filter(id=user.id).exists()
