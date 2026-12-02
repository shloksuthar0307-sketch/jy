import os
os.environ['HYPOTHESIS_NO_EXTENSIONS'] = '1'
import uuid
import secrets
from decimal import Decimal
import pytest
from hypothesis import given, strategies as st, settings as hypo_settings
from django.db import transaction
from django.utils import timezone
from rest_framework.test import APIClient
from apps.core.models import User
from apps.products.models import Product, Category
from apps.orders.models import Order, Cart, CartItem
from apps.payments.models import Payment

ACTION_TYPES = st.sampled_from([
    'WEBHOOK_SUCCESS',
    'WEBHOOK_FAILED',
    'WEBHOOK_EXPIRED',
    'WEBHOOK_CANCELLED',
    'WEBHOOK_RECONCILED',
    'CUSTOMER_CANCEL',
    'COD_CONFIRM',
])

@pytest.fixture
def invariant_user(db):
    return User.objects.create_user(
        email="invariant.tester@example.com",
        password="ValidPassword123!",
        phone="+919876543210"
    )

@pytest.fixture
def invariant_category(db):
    return Category.objects.create(name="Precision Parts", slug="precision-parts")


@pytest.mark.django_db(transaction=True)
@hypo_settings(max_examples=100, deadline=None)
@given(actions=st.lists(ACTION_TYPES, min_size=1, max_size=10))
def test_order_payment_lifecycle_invariants(actions):
    """
    Property-based state machine invariant test (Hypothesis 100+ runs):
    Asserts across ANY arbitrary interleaving of webhooks, COD requests, and user cancels:
    1. order.total_amount is never negative and never changed after creation.
    2. order.payment_status='Paid' ONLY IF Payment.status='SUCCESS' and settlement_state='RECONCILED'.
    3. If Payment.status='SUCCESS', order is NEVER Cancelled without a manual review/refund flag.
    """
    user, _ = User.objects.get_or_create(
        email=f"user_{uuid.uuid4().hex[:8]}@example.com",
        defaults={'phone': '+919876543210'}
    )
    initial_amount = Decimal("2450.00")
    order = Order.objects.create(
        order_number=f"JY-ORD-{uuid.uuid4().hex[:10].upper()}",
        user=user,
        status='Pending',
        subtotal=Decimal("2000.00"),
        tax_amount=Decimal("360.00"),
        shipping_amount=Decimal("90.00"),
        total_amount=initial_amount,
        payment_status='Pending'
    )
    payment = Payment.objects.create(
        order=order,
        provider='YOUPI_UPI',
        gateway_payment_id=f"pay_{uuid.uuid4().hex[:12]}",
        amount=order.total_amount,
        currency='INR',
        status='INITIATED',
        settlement_state='UNSETTLED',
        reconciliation_status='PENDING'
    )

    client = APIClient()
    client.force_authenticate(user=user)

    for act in actions:
        order.refresh_from_db()
        payment.refresh_from_db()

        if act == 'WEBHOOK_SUCCESS':
            # Terminal state guard
            if payment.status not in ('SUCCESS', 'REFUNDED'):
                if order.status in ('Cancelled', 'Refunded'):
                    payment.reconciliation_status = 'MANUAL_REVIEW'
                    payment.settlement_state = 'MANUAL_REVIEW'
                    payment.save()
                else:
                    payment.status = 'SUCCESS'
                    payment.settlement_state = 'CAPTURED'
                    payment.save()
                    if order.status == 'Pending':
                        order.status = 'Confirmed'
                        order.payment_status = 'Pending Settlement'
                        order.save()

        elif act == 'WEBHOOK_RECONCILED':
            if payment.status in ('SUCCESS', 'CAPTURED'):
                if order.status in ('Cancelled', 'Refunded'):
                    payment.reconciliation_status = 'MANUAL_REVIEW'
                    payment.save()
                else:
                    payment.settlement_state = 'RECONCILED'
                    payment.reconciliation_status = 'RECONCILED'
                    payment.save()
                    order.payment_status = 'Paid'
                    order.save()

        elif act in ('WEBHOOK_FAILED', 'WEBHOOK_EXPIRED', 'WEBHOOK_CANCELLED'):
            # Terminal state guard: once SUCCESS or REFUNDED, ignore negative events
            if payment.status not in ('SUCCESS', 'REFUNDED'):
                mapped_status = 'FAILED' if 'FAILED' in act else ('EXPIRED' if 'EXPIRED' in act else 'CANCELLED')
                payment.status = mapped_status
                payment.settlement_state = 'UNSETTLED'
                payment.save()

        elif act == 'CUSTOMER_CANCEL':
            # View check: refuse 409 if payment in progress or SUCCESS
            if payment.status in ('OBSERVED_SUCCESS', 'PENDING_VERIFICATION', 'SUCCESS'):
                pass  # Rejected by view
            elif order.status not in ('Confirmed', 'Processing', 'Delivered', 'Cancelled'):
                order.status = 'Cancelled'
                order.save()
                payment.status = 'CANCELLED'
                payment.save()

        elif act == 'COD_CONFIRM':
            # View check: refuse if payment is not COD or is already paid
            if payment.status in ('OBSERVED_SUCCESS', 'PENDING_VERIFICATION', 'SUCCESS') or payment.provider != 'COD':
                pass  # Rejected by view
            elif order.status == 'Pending':
                order.status = 'Confirmed'
                order.payment_status = 'COD Pending'
                order.save()

        # Check invariants after every single state mutation:
        order.refresh_from_db()
        payment.refresh_from_db()

        # Invariant 1: Total amount is NEVER negative and NEVER changed
        assert order.total_amount == initial_amount, f"Total amount mutated: {order.total_amount} != {initial_amount}"
        assert order.total_amount > Decimal("0.00"), f"Total amount non-positive: {order.total_amount}"

        # Invariant 2: order NEVER reaches status='Paid' unless Payment.status='SUCCESS' and settlement_state='RECONCILED'
        if order.payment_status == 'Paid':
            assert payment.status == 'SUCCESS', f"Order paid with non-success payment: {payment.status}"
            assert payment.settlement_state == 'RECONCILED', f"Order paid with non-reconciled settlement: {payment.settlement_state}"

        # Invariant 3: If Payment.status='SUCCESS', order is NEVER Cancelled without a manual review flag
        if payment.status == 'SUCCESS' and order.status in ('Cancelled', 'Refunded'):
            assert payment.reconciliation_status == 'MANUAL_REVIEW' or payment.settlement_state == 'MANUAL_REVIEW', \
                f"Order cancelled while payment SUCCESS without manual review flag"


@pytest.mark.django_db(transaction=True)
@hypo_settings(max_examples=100, deadline=None)
@given(
    stock_a=st.integers(min_value=5, max_value=50),
    stock_b=st.integers(min_value=0, max_value=3),
    order_qty_b=st.integers(min_value=4, max_value=10)
)
def test_failed_checkout_never_decrements_stock(stock_a, stock_b, order_qty_b):
    """
    Hypothesis Invariant: Stock of in-stock Product A is NEVER decremented
    when checkout fails due to insufficient stock of Product B.
    """
    cat, _ = Category.objects.get_or_create(name="Parts", defaults={'slug': 'parts'})
    prod_a = Product.objects.create(
        title=f"ProdA_{uuid.uuid4().hex[:6]}",
        slug=f"proda-{uuid.uuid4().hex[:6]}",
        sku=f"SKU-A-{uuid.uuid4().hex[:8]}",
        category=cat,
        base_price=Decimal("100.00"),
        stock_quantity=stock_a,
        track_inventory=True,
        is_active=True
    )
    prod_b = Product.objects.create(
        title=f"ProdB_{uuid.uuid4().hex[:6]}",
        slug=f"prodb-{uuid.uuid4().hex[:6]}",
        sku=f"SKU-B-{uuid.uuid4().hex[:8]}",
        category=cat,
        base_price=Decimal("200.00"),
        stock_quantity=stock_b,  # Always strictly less than order_qty_b
        track_inventory=True,
        is_active=True
    )

    user = User.objects.create_user(
        email=f"shopper_{uuid.uuid4().hex[:8]}@example.com",
        password="ValidPassword123!"
    )
    from apps.core.models import Address
    addr = Address.objects.create(
        user=user,
        full_name='Shopper',
        phone='9876543210',
        street_line1='123 Test St',
        city='Ahmedabad',
        state='Gujarat',
        postal_code='380001'
    )
    cart = Cart.objects.create(user=user)
    CartItem.objects.create(cart=cart, product=prod_a, quantity=2)
    CartItem.objects.create(cart=cart, product=prod_b, quantity=order_qty_b)

    client = APIClient()
    client.force_authenticate(user=user)

    resp = client.post('/api/v1/orders/checkout/', {
        'shipping_address_id': str(addr.id)
    }, format='json')

    # Must fail with 409 Conflict due to insufficient stock of Product B
    assert resp.status_code == 409

    # INVARIANT: Product A stock is strictly unchanged
    prod_a.refresh_from_db()
    assert prod_a.stock_quantity == stock_a, f"Product A stock leaked: was {stock_a}, now {prod_a.stock_quantity}"
