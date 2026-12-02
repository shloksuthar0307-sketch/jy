import secrets
from decimal import Decimal
import pytest
from rest_framework.test import APIClient
from apps.core.models import User
from apps.orders.models import Order
from apps.payments.models import Payment

@pytest.fixture
def api_client():
    return APIClient()

@pytest.fixture
def customer_user(db):
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    return User.objects.create_user(
        email="customer1@example.com",
        password=pwd,
        first_name="Customer",
        last_name="One"
    )

@pytest.fixture
def other_user(db):
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    return User.objects.create_user(
        email="customer2@example.com",
        password=pwd,
        first_name="Customer",
        last_name="Two"
    )

@pytest.fixture
def staff_admin_user(db):
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    return User.objects.create_superuser(
        email="admin_audit@example.com",
        password=pwd,
        first_name="Admin",
        last_name="Audit"
    )

@pytest.fixture
def pending_order(db, customer_user):
    order = Order.objects.create(
        order_number="JY-ORD-2026-9001",
        user=customer_user,
        status="Pending",
        subtotal=Decimal("10000.00"),
        tax_amount=Decimal("1800.00"),
        shipping_amount=Decimal("750.00"),
        total_amount=Decimal("12550.00"),
        payment_status="Pending"
    )
    Payment.objects.create(
        order=order,
        provider="COD",
        amount=Decimal("12550.00"),
        status="INITIATED"
    )
    return order

@pytest.mark.django_db
def test_cod_confirm_success(api_client, customer_user, pending_order):
    api_client.force_authenticate(user=customer_user)
    res = api_client.post('/api/v1/payments/cod/confirm/', {
        'order_number': pending_order.order_number
    })
    assert res.status_code == 200
    assert 'Cash on Delivery selected' in res.data['message']

    pending_order.refresh_from_db()
    assert pending_order.status == 'Confirmed'
    assert pending_order.payment_status == 'COD Pending'

@pytest.mark.django_db
def test_cod_confirm_rejects_already_paid(api_client, customer_user, pending_order):
    pending_order.payment_status = 'Paid'
    pending_order.save()

    api_client.force_authenticate(user=customer_user)
    res = api_client.post('/api/v1/payments/cod/confirm/', {
        'order_number': pending_order.order_number
    })
    assert res.status_code == 409
    assert 'cannot be confirmed for COD' in res.data['error']

@pytest.mark.django_db
def test_cod_confirm_rejects_payment_success(api_client, customer_user, pending_order):
    pending_order.payment.status = 'SUCCESS'
    pending_order.payment.save()

    api_client.force_authenticate(user=customer_user)
    res = api_client.post('/api/v1/payments/cod/confirm/', {
        'order_number': pending_order.order_number
    })
    assert res.status_code == 409
    assert 'already been paid' in res.data['error']

@pytest.mark.django_db
def test_shipped_or_cancelled_order_cannot_be_reset(api_client, customer_user):
    order_shipped = Order.objects.create(
        order_number="JY-ORD-SHIPPED",
        user=customer_user,
        status="Shipped",
        subtotal=Decimal("1000.00"),
        total_amount=Decimal("1180.00"),
        payment_status="Paid"
    )
    Payment.objects.create(
        order=order_shipped,
        provider="COD",
        amount=Decimal("1180.00"),
        status="SUCCESS"
    )

    api_client.force_authenticate(user=customer_user)
    # Attempt COD on shipped
    res_cod = api_client.post('/api/v1/payments/cod/confirm/', {
        'order_number': order_shipped.order_number
    })
    assert res_cod.status_code == 409

@pytest.mark.django_db
def test_invalid_admin_order_transitions(api_client, staff_admin_user, customer_user):
    api_client.force_authenticate(user=staff_admin_user)
    order = Order.objects.create(
        order_number="JY-ORD-TRANS-TEST",
        user=customer_user,
        status="Pending",
        subtotal=Decimal("1000.00"),
        total_amount=Decimal("1180.00"),
        payment_status="Pending"
    )

    # Invalid: Pending -> Shipped (must go through Confirmed/Processing/Ready for Dispatch)
    res_bad = api_client.patch(f'/api/v1/admin/orders/{order.id}/status/', {'status': 'Shipped'})
    assert res_bad.status_code == 400

    # Cannot transition to Confirmed without payment or COD
    res_conf_no_pay = api_client.patch(f'/api/v1/admin/orders/{order.id}/status/', {'status': 'Confirmed'})
    assert res_conf_no_pay.status_code == 400

@pytest.mark.django_db
def test_customer_cannot_touch_another_users_order(api_client, other_user, pending_order):
    api_client.force_authenticate(user=other_user)
    # Attempt to view details
    res_get = api_client.get(f'/api/v1/orders/{pending_order.order_number}/')
    assert res_get.status_code == 404

    # Attempt to COD confirm
    res_cod = api_client.post('/api/v1/payments/cod/confirm/', {
        'order_number': pending_order.order_number
    })
    assert res_cod.status_code == 404
