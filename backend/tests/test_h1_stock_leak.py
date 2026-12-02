import pytest
from decimal import Decimal
from rest_framework.test import APIClient
from apps.core.models import User, Address
from apps.products.models import Product, Category
from apps.orders.models import Cart, CartItem, Order


@pytest.mark.django_db
def test_checkout_stock_leak_rolls_back_on_insufficient_stock():
    """
    H1: Cart with product A (in stock) + product B (insufficient).
    When checkout returns 409, A's stock must remain unchanged and no Order exists.
    """
    user = User.objects.create_user(
        email='stockbuyer@example.com',
        password='TestPassword123!',
        first_name='Stock',
        last_name='Buyer'
    )
    client = APIClient()
    client.force_authenticate(user=user)

    category = Category.objects.create(name='Heavy Hardware', slug='heavy-hardware')
    
    product_a = Product.objects.create(
        category=category,
        title='Industrial Fastener A',
        slug='fastener-a',
        sku='FST-A-001',
        base_price=Decimal('100.00'),
        stock_quantity=10,
        track_inventory=True,
        is_active=True
    )
    
    product_b = Product.objects.create(
        category=category,
        title='Industrial Fastener B',
        slug='fastener-b',
        sku='FST-B-001',
        base_price=Decimal('200.00'),
        stock_quantity=1,  # Only 1 in stock
        track_inventory=True,
        is_active=True
    )

    address = Address.objects.create(
        user=user,
        full_name='Test Buyer',
        phone='9876543210',
        street_line1='Plot 123 GIDC',
        city='Ahmedabad',
        state='Gujarat',
        postal_code='380001',
        country='IN'
    )

    cart = Cart.objects.create(user=user)
    CartItem.objects.create(cart=cart, product=product_a, quantity=5)
    CartItem.objects.create(cart=cart, product=product_b, quantity=5)  # 5 > 1, will fail

    res = client.post('/api/v1/orders/checkout/', {
        'shipping_address_id': str(address.id)
    }, format='json')

    assert res.status_code == 409
    assert 'Insufficient stock' in res.data['error']

    # CRITICAL CHECK: Product A stock must NOT have leaked / decremented
    product_a.refresh_from_db()
    assert product_a.stock_quantity == 10, f"Stock leaked! Expected 10, got {product_a.stock_quantity}"

    product_b.refresh_from_db()
    assert product_b.stock_quantity == 1

    # No order should have been created
    assert Order.objects.filter(user=user).count() == 0
