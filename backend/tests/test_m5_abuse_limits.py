import pytest
from decimal import Decimal
from rest_framework.test import APIClient
from apps.core.models import User, Address
from apps.orders.models import Order, Cart, CartItem
from apps.products.models import Product, Category


@pytest.fixture
def abuse_setup(db):
    user = User.objects.create_user(
        email="shopper_m5@example.com",
        password="ValidPassword123!",
        is_verified=True
    )
    address = Address.objects.create(
        user=user,
        full_name="Shopper M5",
        street_line1="123 Industrial Way",
        city="Rajkot",
        state="Gujarat",
        postal_code="360001",
        country="India",
        phone="+919876543210"
    )
    category = Category.objects.create(name="Bearings", slug="bearings")
    products = [
        Product.objects.create(
            title=f"Product {i}",
            slug=f"product-{i}",
            sku=f"SKU-{i}",
            category=category,
            base_price=Decimal("100.00"),
            stock_quantity=50,
            is_active=True
        ) for i in range(55)
    ]
    return {
        "user": user,
        "address": address,
        "category": category,
        "products": products
    }


@pytest.mark.django_db
def test_cap_pending_orders_per_user(abuse_setup):
    """M5: Users cannot initiate checkout if they already have 3 open Pending orders."""
    user = abuse_setup["user"]
    address = abuse_setup["address"]
    product = abuse_setup["products"][0]

    # Create 3 open Pending orders for this user
    for i in range(3):
        Order.objects.create(
            user=user,
            order_number=f"ORD-PENDING-CAP-{i}",
            subtotal=Decimal("100.00"),
            total_amount=Decimal("100.00"),
            status="Pending"
        )

    # Cart with 1 item
    cart = Cart.objects.create(user=user)
    CartItem.objects.create(cart=cart, product=product, quantity=1)

    client = APIClient()
    client.force_authenticate(user=user)

    res = client.post("/api/v1/orders/checkout/", {
        "shipping_address_id": str(address.id),
        "notes": "Test pending cap"
    })
    assert res.status_code == 400
    assert "pending orders" in res.data.get("error", "").lower()


@pytest.mark.django_db
def test_cap_cart_line_items_at_50(abuse_setup):
    """M5: Cart line items capped at 50 distinct items."""
    user = abuse_setup["user"]
    products = abuse_setup["products"]

    cart = Cart.objects.create(user=user)
    # Populate 50 distinct items
    for i in range(50):
        CartItem.objects.create(cart=cart, product=products[i], quantity=1)

    client = APIClient()
    client.force_authenticate(user=user)

    # Attempt to add 51st item
    res = client.post("/api/v1/cart/items/", {
        "product_id": str(products[50].id),
        "quantity": 1
    })
    assert res.status_code == 400
    assert "50" in res.data.get("error", "")


@pytest.mark.django_db
def test_reject_quote_uploads_early_on_content_length(abuse_setup):
    """M5: Quote requests with Content-Length > 16MB rejected early with HTTP 413."""
    client = APIClient()
    large_size = 17 * 1024 * 1024  # 17MB

    res = client.post(
        "/api/v1/quotes/",
        {"category_id": str(abuse_setup["category"].id)},
        CONTENT_LENGTH=str(large_size)
    )
    assert res.status_code == 413
