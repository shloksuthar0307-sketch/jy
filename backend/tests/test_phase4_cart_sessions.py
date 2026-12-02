import secrets
from decimal import Decimal
from datetime import timedelta
import pytest
from django.utils import timezone
from django.core.management import call_command
from rest_framework.test import APIClient
from apps.core.models import User
from apps.products.models import Category, Product
from apps.orders.models import Cart, CartItem

@pytest.fixture
def api_client():
    return APIClient()

@pytest.fixture
def sample_user(db):
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    return User.objects.create_user(
        email="cartuser@example.com",
        password=pwd,
        first_name="Cart",
        last_name="User"
    )

@pytest.fixture
def sample_product(db):
    cat = Category.objects.create(name="LED Mirrors", slug="led-mirrors-cart", display_order=1)
    return Product.objects.create(
        category=cat,
        title="Vanity Reflection Mirror",
        slug="vanity-reflection-mirror",
        sku="JY-VAN-001",
        purchase_mode="buy_now",
        base_price=Decimal("8500.00"),
        is_active=True
    )

@pytest.mark.django_db
def test_anonymous_get_cart_creates_no_database_rows(api_client):
    initial_cart_count = Cart.objects.count()
    res = api_client.get('/api/v1/cart/')
    assert res.status_code == 200
    assert res.data['items'] == []
    assert res.data['subtotal'] == '0.00'
    assert Cart.objects.count() == initial_cart_count

@pytest.mark.django_db
def test_guest_cart_merges_into_user_cart_on_login(api_client, sample_user, sample_product):
    # 1. Add item as guest
    res_add = api_client.post('/api/v1/cart/items/', {
        'product_id': str(sample_product.id),
        'quantity': 2
    })
    assert res_add.status_code == 200
    assert Cart.objects.filter(user__isnull=True).exists()

    # 2. Login
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    sample_user.set_password(pwd)
    sample_user.save()

    res_login = api_client.post('/api/v1/auth/login/', {
        'email': sample_user.email,
        'password': pwd
    })
    assert res_login.status_code == 200

    # User cart should now have the item and guest cart deleted
    user_cart = Cart.objects.get(user=sample_user)
    assert user_cart.items.filter(product=sample_product).first().quantity == 2
    assert not Cart.objects.filter(user__isnull=True).exists()

@pytest.mark.django_db
def test_purge_stale_carts_management_command(db):
    now = timezone.now()
    # Stale guest cart (40 days old)
    c1 = Cart.objects.create(session_key="stale_session_1")
    Cart.objects.filter(id=c1.id).update(updated_at=now - timedelta(days=40))

    # Fresh guest cart (5 days old)
    c2 = Cart.objects.create(session_key="fresh_session_2")
    Cart.objects.filter(id=c2.id).update(updated_at=now - timedelta(days=5))

    call_command('purge_stale_carts', days=30)

    assert not Cart.objects.filter(id=c1.id).exists()
    assert Cart.objects.filter(id=c2.id).exists()
