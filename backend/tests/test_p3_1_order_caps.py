import pytest
from decimal import Decimal
from django.db import IntegrityError
from rest_framework import status
from rest_framework.test import APIClient
from apps.core.models import User, Address
from apps.orders.models import Order, Cart, CartItem
from apps.products.models import Product, Category


@pytest.fixture
def order_user(db):
    user = User.objects.create_user(
        email="p31_user@example.com",
        password="ValidPassword123!",
        is_verified=True
    )
    address = Address.objects.create(
        user=user,
        full_name="P31 User",
        street_line1="45 GIDC Vatva",
        city="Ahmedabad",
        state="Gujarat",
        postal_code="382445",
        country="India",
        phone="+919876543210"
    )
    cat = Category.objects.create(name="Fittings", slug="fittings")
    prod = Product.objects.create(
        title="Brass Fitting",
        slug="brass-fitting",
        sku="BF-100",
        category=cat,
        base_price=Decimal("150.00"),
        stock_quantity=500,
        max_order_quantity=25,
        is_active=True
    )
    return {"user": user, "address": address, "product": prod, "category": cat}


@pytest.mark.django_db
def test_cart_item_null_variant_unique_constraint(order_user):
    """3.1: UniqueConstraint prevents duplicate CartItem rows for NULL variant."""
    user = order_user["user"]
    prod = order_user["product"]
    cart = Cart.objects.create(user=user)

    CartItem.objects.create(cart=cart, product=prod, variant=None, quantity=2)

    with pytest.raises(IntegrityError):
        # Attempt direct database creation of second item with NULL variant
        CartItem.objects.create(cart=cart, product=prod, variant=None, quantity=3)


@pytest.mark.django_db
def test_max_order_quantity_enforced_in_cart(order_user):
    """3.1: Quantity added to cart is capped at product.max_order_quantity."""
    user = order_user["user"]
    prod = order_user["product"]
    client = APIClient()
    client.force_authenticate(user=user)

    # Attempt to add 50 items when max_order_quantity is 25
    res = client.post("/api/v1/cart/items/", {
        "product_id": str(prod.id),
        "quantity": 50
    })
    assert res.status_code == status.HTTP_200_OK
    cart_item = CartItem.objects.filter(cart__user=user, product=prod).first()
    assert cart_item.quantity == 25
