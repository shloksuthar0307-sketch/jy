import secrets
from decimal import Decimal
import pytest
from rest_framework.test import APIClient
from apps.core.models import User, Address
from apps.products.models import Category, Product
from apps.quotations.models import QuoteRequest
from apps.orders.models import Order, Cart, CartItem

@pytest.fixture
def api_client():
    return APIClient()

@pytest.fixture
def sample_user(db):
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    return User.objects.create_user(
        email="testcustomer@example.com",
        password=pwd,
        first_name="Rohit",
        last_name="Patel",
        phone="+919898000000"
    )

@pytest.fixture
def admin_user(db):
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    return User.objects.create_superuser(
        email="admin_test@jyotiengineering.example",
        password=pwd,
        first_name="Admin",
        last_name="Staff"
    )

@pytest.fixture
def catalog_data(db):
    cat1 = Category.objects.create(name="LED Mirrors", slug="led-mirrors", display_order=1)
    cat2 = Category.objects.create(name="CNC Partition Walls", slug="cnc-partition-walls", display_order=2)
    cat3 = Category.objects.create(name="Wall Mirrors", slug="wall-mirrors", display_order=3)
    cat4 = Category.objects.create(name="Custom Mirrors", slug="custom-mirrors", display_order=4)
    cat5 = Category.objects.create(name="Full-Length Mirrors", slug="full-length-mirrors", display_order=5)
    cat6 = Category.objects.create(name="Custom Partition Designs", slug="custom-partition-designs", display_order=6)
    cat7 = Category.objects.create(name="Custom Long Door Handles", slug="custom-long-door-handles", display_order=7)

    products = []
    for i in range(1, 9):
        p = Product.objects.create(
            category=cat1 if i % 2 == 0 else cat2,
            title=f"Architectural Specimen {i}",
            slug=f"architectural-specimen-{i}",
            sku=f"JY-SPEC-{i:03d}",
            purchase_mode="buy_now" if i <= 4 else ("request_quote" if i <= 6 else "hybrid"),
            base_price=Decimal("15000.00") if i <= 4 or i > 6 else None,
            stock_quantity=10,
            is_active=True
        )
        products.append(p)
    return {'categories': [cat1, cat2, cat3, cat4, cat5, cat6, cat7], 'products': products}

@pytest.mark.django_db
def test_health_check(api_client, admin_user):
    response = api_client.get('/api/v1/health/')
    assert response.status_code == 200
    assert response.data['status'] == 'healthy'
    assert 'database' not in response.data

    api_client.force_authenticate(user=admin_user)
    response_staff = api_client.get('/api/v1/health/')
    assert response_staff.status_code == 200
    assert response_staff.data['database'] == 'connected'

@pytest.mark.django_db
def test_categories_list(api_client, catalog_data):
    response = api_client.get('/api/v1/categories/')
    assert response.status_code == 200
    assert len(response.data) >= 7

@pytest.mark.django_db
def test_products_list_and_filter(api_client, catalog_data):
    response = api_client.get('/api/v1/products/')
    assert response.status_code == 200
    assert response.data['count'] >= 8

    # Filter by purchase_mode
    response_quote = api_client.get('/api/v1/products/?purchase_mode=request_quote')
    assert response_quote.status_code == 200
    for p in response_quote.data['results']:
        assert p['purchase_mode'] == 'request_quote'

@pytest.mark.django_db
def test_quote_submission(api_client, catalog_data):
    category = catalog_data['categories'][0]
    payload = {
        'customer_name': 'Meera Desai',
        'customer_email': 'meera@architects.in',
        'customer_phone': '+919876543210',
        'category_id': str(category.id),
        'dimensions_text': '2800mm x 1400mm',
        'material_preference': 'Brushed Brass PVD',
        'installation_required': 'true',
        'project_location': 'Ahmedabad, Gujarat',
        'additional_notes': 'Architectural foyer partition screen.'
    }
    response = api_client.post('/api/v1/quotes/', payload, format='multipart')
    assert response.status_code == 201
    assert 'quote_number' in response.data
    assert response.data['quote_number'].startswith('JY-QR-')

@pytest.mark.django_db
def test_cart_and_checkout_pricing_authority(api_client, sample_user, catalog_data):
    api_client.force_authenticate(user=sample_user)

    # 1. Add buy_now product to cart
    product = Product.objects.filter(purchase_mode='buy_now').first()
    assert product is not None

    add_res = api_client.post('/api/v1/cart/items/', {'product_id': str(product.id), 'quantity': 2})
    assert add_res.status_code == 200
    expected_subtotal = float(product.base_price * 2)
    assert float(add_res.data['subtotal']) == expected_subtotal

    # 2. Add address
    addr = Address.objects.create(
        user=sample_user,
        full_name="Rohit Patel",
        phone="+919898000000",
        street_line1="402, Titanium Heights, Prahlad Nagar",
        city="Ahmedabad",
        state="Gujarat",
        postal_code="380015",
        is_default=True
    )

    # 3. Checkout (Backend calculates total, taxes, and shipping)
    checkout_res = api_client.post('/api/v1/orders/checkout/', {'shipping_address_id': str(addr.id)})
    assert checkout_res.status_code == 201
    assert 'order_number' in checkout_res.data
    assert float(checkout_res.data['subtotal']) == expected_subtotal
    assert float(checkout_res.data['tax_amount']) == round(expected_subtotal * 0.18, 2)

@pytest.mark.django_db
def test_quote_only_product_rejected_from_cart(api_client, catalog_data):
    product = Product.objects.filter(purchase_mode='request_quote').first()
    assert product is not None

    res = api_client.post('/api/v1/cart/items/', {'product_id': str(product.id), 'quantity': 1})
    assert res.status_code == 400
    assert 'custom architectural quotation' in res.data['error']

@pytest.mark.django_db
def test_admin_analytics_requires_permission(api_client, sample_user, admin_user):
    # Customer forbidden
    api_client.force_authenticate(user=sample_user)
    res_forbidden = api_client.get('/api/v1/auth/admin/analytics/')
    assert res_forbidden.status_code == 403

    # Admin allowed
    api_client.force_authenticate(user=admin_user)
    res_ok = api_client.get('/api/v1/auth/admin/analytics/')
    assert res_ok.status_code == 200
    assert 'total_orders' in res_ok.data
    assert 'total_revenue' in res_ok.data
    assert 'pending_quotations' in res_ok.data
