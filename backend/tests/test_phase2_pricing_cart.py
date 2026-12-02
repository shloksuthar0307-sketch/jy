import secrets
from decimal import Decimal
import pytest
from django.utils import timezone
from rest_framework.test import APIClient
from apps.core.models import User, Address
from apps.products.models import Category, Product, ProductVariant
from apps.orders.models import Cart, CartItem, Order
from apps.orders.pricing import calculate_totals

@pytest.fixture
def api_client():
    return APIClient()

@pytest.fixture
def customer_user(db):
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    return User.objects.create_user(
        email="buyer@example.com",
        password=pwd,
        first_name="Buyer",
        last_name="Test"
    )

@pytest.fixture
def admin_user(db):
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    return User.objects.create_superuser(
        email="admin_pricing@example.com",
        password=pwd,
        first_name="Admin",
        last_name="Pricing"
    )

@pytest.fixture
def test_category(db):
    return Category.objects.create(name="LED Mirrors", slug="led-mirrors", display_order=1)

@pytest.fixture
def priced_product(db, test_category):
    return Product.objects.create(
        category=test_category,
        title="Halo Edge LED Mirror",
        slug="halo-edge-led-mirror",
        sku="JY-LED-TEST-001",
        purchase_mode="buy_now",
        base_price=Decimal("12450.50"),
        track_inventory=True,
        stock_quantity=5,
        is_active=True
    )

@pytest.fixture
def customer_address(db, customer_user):
    return Address.objects.create(
        user=customer_user,
        full_name="Buyer Test",
        phone="+919876543210",
        street_line1="100 Commercial Road",
        city="Ahmedabad",
        state="Gujarat",
        postal_code="380015",
        is_default=True
    )

@pytest.mark.django_db
def test_zero_or_null_price_product_cannot_be_added_or_checked_out(api_client, customer_user, test_category, customer_address):
    api_client.force_authenticate(user=customer_user)

    null_price_prod = Product.objects.create(
        category=test_category,
        title="Unpriced Partition",
        slug="unpriced-partition",
        sku="JY-NULL-001",
        purchase_mode="buy_now",
        base_price=None,
        is_active=True
    )

    zero_price_prod = Product.objects.create(
        category=test_category,
        title="Free Mirror Error",
        slug="free-mirror-error",
        sku="JY-ZERO-001",
        purchase_mode="buy_now",
        base_price=Decimal("0.00"),
        is_active=True
    )

    # Adding null price product -> 400
    res_null = api_client.post('/api/v1/cart/items/', {'product_id': str(null_price_prod.id), 'quantity': 1})
    assert res_null.status_code == 400

    # Adding zero price product -> 400
    res_zero = api_client.post('/api/v1/cart/items/', {'product_id': str(zero_price_prod.id), 'quantity': 1})
    assert res_zero.status_code == 400

@pytest.mark.django_db
def test_bad_or_foreign_variant_returns_400(api_client, customer_user, test_category, priced_product):
    api_client.force_authenticate(user=customer_user)

    other_prod = Product.objects.create(
        category=test_category,
        title="Other Mirror",
        slug="other-mirror",
        sku="JY-OTHER-001",
        purchase_mode="buy_now",
        base_price=Decimal("15000.00"),
        is_active=True
    )
    foreign_variant = ProductVariant.objects.create(
        product=other_prod,
        variant_name="Titanium Gold Trim",
        sku="JY-OTHER-VAR-1",
        price_adjustment=Decimal("1000.00")
    )

    # Passing foreign variant that belongs to another product -> 400
    res = api_client.post('/api/v1/cart/items/', {
        'product_id': str(priced_product.id),
        'variant_id': str(foreign_variant.id),
        'quantity': 1
    })
    assert res.status_code == 400
    assert 'variant does not belong' in res.data['error']

@pytest.mark.django_db
def test_totals_decimal_math_and_worked_example():
    class MockItem:
        def __init__(self, price):
            self.total_price = price

    # Worked example: 12450.50
    # Tax @ 18% = 12450.50 * 0.18 = 2241.09
    # Shipping = 750.00 (< 15000 threshold)
    # Total = 12450.50 + 2241.09 + 750.00 = 15441.59
    items = [MockItem(Decimal('12450.50'))]
    totals = calculate_totals(items)

    assert totals['subtotal'] == Decimal('12450.50')
    assert totals['tax_amount'] == Decimal('2241.09')
    assert totals['shipping_amount'] == Decimal('750.00')
    assert totals['total_amount'] == Decimal('15441.59')

    # Worked example with free shipping threshold (>= 15000)
    items_free_ship = [MockItem(Decimal('15000.00'))]
    totals_free = calculate_totals(items_free_ship)
    assert totals_free['subtotal'] == Decimal('15000.00')
    assert totals_free['tax_amount'] == Decimal('2700.00')
    assert totals_free['shipping_amount'] == Decimal('0.00')
    assert totals_free['total_amount'] == Decimal('17700.00')

@pytest.mark.django_db
def test_checkout_oversell_blocked_and_stock_restore_on_cancel(api_client, customer_user, priced_product, customer_address):
    api_client.force_authenticate(user=customer_user)

    # Initial stock is 5
    assert priced_product.stock_quantity == 5

    # Try to add & checkout 6 items -> 409
    api_client.post('/api/v1/cart/items/', {'product_id': str(priced_product.id), 'quantity': 6})
    res_oversell = api_client.post('/api/v1/orders/checkout/', {'shipping_address_id': str(customer_address.id)})
    assert res_oversell.status_code == 409
    assert 'Insufficient stock' in res_oversell.data['error']

    # Clear cart, add 3 items (valid)
    api_client.post('/api/v1/cart/clear/')
    api_client.post('/api/v1/cart/items/', {'product_id': str(priced_product.id), 'quantity': 3})
    res_ok = api_client.post('/api/v1/orders/checkout/', {'shipping_address_id': str(customer_address.id)})
    assert res_ok.status_code == 201

    priced_product.refresh_from_db()
    assert priced_product.stock_quantity == 2

    # Cancel order -> stock restored to 5
    order_num = res_ok.data['order_number']
    order = Order.objects.get(order_number=order_num)
    order.transition_to('Cancelled')
    order.save()

    priced_product.refresh_from_db()
    assert priced_product.stock_quantity == 5

@pytest.mark.django_db
def test_input_validation_invalid_quantities_and_bad_params(api_client, customer_user, priced_product):
    api_client.force_authenticate(user=customer_user)

    # Quantity "abc" -> 400
    res_abc = api_client.post('/api/v1/cart/items/', {'product_id': str(priced_product.id), 'quantity': 'abc'})
    assert res_abc.status_code == 400

    # Quantity "-1" -> 400
    res_neg = api_client.post('/api/v1/cart/items/', {'product_id': str(priced_product.id), 'quantity': -1})
    assert res_neg.status_code == 400

    # Quantity 0 -> 400 (min_value is 1)
    res_zero = api_client.post('/api/v1/cart/items/', {'product_id': str(priced_product.id), 'quantity': 0})
    assert res_zero.status_code == 400

    # Quantity 10**9 -> 400 (max_value is 1000)
    res_huge = api_client.post('/api/v1/cart/items/', {'product_id': str(priced_product.id), 'quantity': 10**9})
    assert res_huge.status_code == 400

    # Product list with bad min_price -> 400
    res_bad_price = api_client.get('/api/v1/products/?min_price=not_a_number')
    assert res_bad_price.status_code == 400

    res_neg_price = api_client.get('/api/v1/products/?min_price=-500')
    assert res_neg_price.status_code == 400
