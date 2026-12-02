import secrets
import os
from decimal import Decimal
from datetime import timedelta
import pytest
from django.utils import timezone
from django.conf import settings
from django.core.cache import cache
from django.db import connection, transaction
from rest_framework.test import APIClient
from rest_framework import status
from django.core.management import call_command

from apps.core.models import User, Address
from apps.products.models import Category, Product, ProductVariant
from apps.orders.models import Cart, CartItem, Order, OrderItem
from apps.payments.models import Payment
from apps.core.views import get_client_ip
from apps.core.admin import UserAdmin, CustomUserCreationForm

@pytest.fixture
def api_client():
    return APIClient()

@pytest.fixture
def auth_user(db):
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    user = User.objects.create_user(
        email=f"user_{secrets.token_hex(4)}@example.com",
        password=pwd,
        first_name="Audit",
        last_name="Tester",
        role="CUSTOMER",
        is_verified=True
    )
    user._raw_password = pwd
    return user

@pytest.fixture
def staff_user(db):
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    user = User.objects.create_user(
        email=f"staff_{secrets.token_hex(4)}@example.com",
        password=pwd,
        first_name="Staff",
        last_name="Auditor",
        role="STAFF",
        is_verified=True
    )
    user._raw_password = pwd
    return user

@pytest.fixture
def sample_product(db):
    cat = Category.objects.create(name="Sensors", slug=f"sensors-{secrets.token_hex(4)}", display_order=1)
    prod = Product.objects.create(
        category=cat,
        title="Laser Sensor Unit",
        slug=f"laser-sensor-{secrets.token_hex(4)}",
        sku=f"JY-LSR-{secrets.token_hex(3).upper()}",
        purchase_mode="buy_now",
        base_price=Decimal("1500.00"),
        track_inventory=True,
        stock_quantity=100,
        is_active=True
    )
    return prod

# --- H1: Client IP & Spoofing Regression ---

@pytest.mark.django_db
def test_h1_client_ip_honors_num_proxies(rf):
    # With NUM_PROXIES=1:
    # Client sends: X-Forwarded-For: "spoofed.ip.1.1, real.client.ip.2"
    # and REMOTE_ADDR: "reverse.proxy.ip.3"
    # BaseThrottle().get_ident() takes the hop right before proxy: real.client.ip.2
    req = rf.get('/api/v1/products/', HTTP_X_FORWARDED_FOR='spoofed.ip.1.1, 198.51.100.4', REMOTE_ADDR='10.0.0.1')
    client_ip = get_client_ip(req)
    assert client_ip == '198.51.100.4'
    assert client_ip != 'spoofed.ip.1.1'

# --- H2: Inventory-Hoarding DoS Regression ---

@pytest.mark.django_db
def test_h2_cart_item_quantity_capped_at_1000(api_client, auth_user, sample_product):
    api_client.force_authenticate(user=auth_user)
    
    # First add: 600
    res1 = api_client.post('/api/v1/cart/items/', {
        'product_id': str(sample_product.id),
        'quantity': 600
    })
    assert res1.status_code == status.HTTP_200_OK
    assert res1.data['items'][0]['quantity'] == 600

    # Second add: 600 -> Total should cap at 1000, not 1200
    res2 = api_client.post('/api/v1/cart/items/', {
        'product_id': str(sample_product.id),
        'quantity': 600
    })
    assert res2.status_code == status.HTTP_200_OK
    assert res2.data['items'][0]['quantity'] == 1000

@pytest.mark.django_db
def test_h2_customer_order_cancellation(api_client, auth_user, sample_product):
    api_client.force_authenticate(user=auth_user)
    
    # Place an order
    addr = Address.objects.create(
        user=auth_user, full_name="Tester", phone="9876543210",
        street_line1="10 GIDC", city="Ahmedabad", state="Gujarat",
        postal_code="382445", country="India", is_default=True
    )
    api_client.post('/api/v1/cart/items/', {'product_id': str(sample_product.id), 'quantity': 5})
    init_stock = sample_product.stock_quantity

    checkout_res = api_client.post('/api/v1/orders/checkout/', {'shipping_address_id': str(addr.id)})
    assert checkout_res.status_code == status.HTTP_201_CREATED
    order_no = checkout_res.data['order_number']
    
    sample_product.refresh_from_db()
    assert sample_product.stock_quantity == init_stock - 5

    # Customer cancels their own order
    cancel_res = api_client.post(f'/api/v1/orders/{order_no}/cancel/')
    assert cancel_res.status_code == status.HTTP_200_OK
    assert cancel_res.data['status'] == 'Cancelled'

    # Verify inventory was automatically restored
    sample_product.refresh_from_db()
    assert sample_product.stock_quantity == init_stock

    # Cannot cancel again
    cancel_res2 = api_client.post(f'/api/v1/orders/{order_no}/cancel/')
    assert cancel_res2.status_code == status.HTTP_409_CONFLICT

@pytest.mark.django_db
def test_h2_stale_order_cancellation_management_command(auth_user, sample_product):
    init_stock = sample_product.stock_quantity
    sample_product.stock_quantity -= 10
    sample_product.save()

    # Create an old pending order
    order = Order.objects.create(
        order_number=f"JY-ORD-STALE-{secrets.token_hex(3).upper()}",
        user=auth_user,
        status='Pending',
        payment_status='Pending',
        subtotal=Decimal("15000.00"),
        total_amount=Decimal("17700.00")
    )
    OrderItem.objects.create(
        order=order, product=sample_product, quantity=10,
        unit_price=sample_product.base_price, total_price=Decimal("15000.00")
    )
    # Manually backdate created_at
    Order.objects.filter(id=order.id).update(created_at=timezone.now() - timedelta(minutes=45))

    call_command('cancel_stale_orders', minutes=30)
    order.refresh_from_db()
    assert order.status == 'Cancelled'

    sample_product.refresh_from_db()
    assert sample_product.stock_quantity == init_stock

# --- H3: Axes & Caches Regression ---

@pytest.mark.django_db
def test_h3_axes_installed_and_configured():
    assert 'axes' in settings.INSTALLED_APPS
    assert 'axes.middleware.AxesMiddleware' in settings.MIDDLEWARE
    assert 'axes.backends.AxesStandaloneBackend' in settings.AUTHENTICATION_BACKENDS
    assert hasattr(settings, 'CACHES')
    assert 'default' in settings.CACHES

# --- H4: Payment State-Machine Gaps Regression ---

@pytest.mark.django_db
def test_h4_create_order_rejects_non_pending_or_paid(api_client, auth_user, sample_product):
    api_client.force_authenticate(user=auth_user)
    
    order = Order.objects.create(
        order_number=f"JY-ORD-{secrets.token_hex(3).upper()}",
        user=auth_user,
        status='Confirmed',
        payment_status='Paid',
        subtotal=Decimal("1500.00"),
        total_amount=Decimal("1770.00")
    )
    
    res = api_client.post('/api/v1/payments/cod/confirm/', {
        'order_number': order.order_number
    })
    assert res.status_code == status.HTTP_409_CONFLICT
    assert 'cannot be confirmed for COD' in res.data['error']

@pytest.mark.django_db
def test_h4_admin_mark_cod_paid(api_client, staff_user, auth_user):
    api_client.force_authenticate(user=staff_user)
    
    order = Order.objects.create(
        order_number=f"JY-ORD-COD-{secrets.token_hex(3).upper()}",
        user=auth_user,
        status='Confirmed',
        payment_status='COD Pending',
        subtotal=Decimal("2000.00"),
        total_amount=Decimal("2360.00")
    )
    Payment.objects.create(
        order=order,
        provider='COD',
        amount=order.total_amount,
        status='INITIATED'
    )

    res = api_client.post(f'/api/v1/admin/orders/{order.id}/mark-cod-paid/')
    assert res.status_code == status.HTTP_200_OK
    assert res.data['payment_status'] == 'Paid'

    order.refresh_from_db()
    assert order.payment_status == 'Paid'
    assert order.payment.status == 'SUCCESS'

# --- H5: Checkout select_for_update OF self Regression ---

@pytest.mark.django_db
def test_h5_select_for_update_outer_join_safety(auth_user, sample_product):
    cart = Cart.objects.create(user=auth_user)
    CartItem.objects.create(cart=cart, product=sample_product, variant=None, quantity=1)

    # Test the exact query executed during checkout:
    with transaction.atomic():
        items_qs = cart.items.select_for_update(of=('self',)).select_related('product', 'variant')
        # Check generated SQL syntax
        sql = str(items_qs.query)
        # Verify OF target is present on PostgreSQL
        if connection.vendor == 'postgresql':
            assert 'OF "orders_cartitem"' in sql or 'OF orders_cartitem' in sql
        items = list(items_qs)
        assert len(items) == 1

# --- M2: Refresh Token Omitted from Response Body ---

@pytest.mark.django_db
def test_m2_refresh_token_not_in_json_body(api_client, auth_user):
    # 1. Login
    res_login = api_client.post('/api/v1/auth/login/', {
        'email': auth_user.email,
        'password': auth_user._raw_password
    })
    assert res_login.status_code == status.HTTP_200_OK
    assert 'access' in res_login.data['tokens']
    assert 'refresh' not in res_login.data['tokens']
    assert 'refresh_token' in res_login.cookies

    # 2. Register
    reg_email = f"new_{secrets.token_hex(4)}@example.com"
    res_reg = api_client.post('/api/v1/auth/register/', {
        'email': reg_email,
        'password': 'StrongPassword123!',
        'first_name': 'New',
        'last_name': 'Customer'
    })
    assert res_reg.status_code == status.HTTP_201_CREATED
    assert 'Registration request received' in res_reg.data.get('message', '')
    assert 'tokens' not in res_reg.data
    assert 'user' not in res_reg.data
    assert 'refresh_token' not in res_reg.cookies

    # 3. Refresh
    api_client.cookies = res_login.cookies
    res_refresh = api_client.post('/api/v1/auth/token/refresh/', {})
    assert res_refresh.status_code == status.HTTP_200_OK
    assert 'access' in res_refresh.data
    assert 'refresh' not in res_refresh.data

# --- M10: Admin User Creation Hashes Passwords ---

@pytest.mark.django_db
def test_m10_admin_hashes_user_password():
    raw_pwd = "AdminCreatedPassword123!"
    form_data = {
        'email': f"admin_created_{secrets.token_hex(4)}@example.com",
        'first_name': 'Admin',
        'last_name': 'Made',
        'role': 'CUSTOMER',
        'password1': raw_pwd,
        'password2': raw_pwd,
    }
    form = CustomUserCreationForm(data=form_data)
    assert form.is_valid(), form.errors
    user = form.save()

    assert user.password != raw_pwd
    assert user.password.startswith(('pbkdf2_sha256$', 'argon2'))
    assert user.check_password(raw_pwd)

# --- M11: Stale Scripts Directory Removed ---

def test_m11_scripts_directory_deleted():
    scripts_dir = os.path.join(settings.BASE_DIR.parent, 'scripts')
    assert not os.path.exists(scripts_dir)
