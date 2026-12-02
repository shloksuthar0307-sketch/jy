import time
from decimal import Decimal
from unittest.mock import patch, MagicMock
import pytest
from rest_framework.test import APIClient
from apps.core.models import User
from apps.orders.models import Order
from apps.payments.models import Payment

@pytest.mark.django_db(transaction=True)
def test_optimistic_session_creation_does_not_hold_lock_during_gateway_call():
    user = User.objects.create_user(
        email="customer@example.com",
        password="ValidPassword123!",
        phone="+919876543210"
    )
    order = Order.objects.create(
        order_number="JY-ORD-2026-OPT1",
        user=user,
        status="Pending",
        subtotal=Decimal("1000.00"),
        tax_amount=Decimal("180.00"),
        shipping_amount=Decimal("50.00"),
        total_amount=Decimal("1230.00"),
        payment_status="Pending"
    )

    client = APIClient()
    client.force_authenticate(user=user)

    captured_phone = []

    def mock_create_session(order_id, amount, currency, customer_name, customer_email, customer_phone, idempotency_key):
        captured_phone.append(customer_phone)
        # Verify order can still be read/queried without lock during gateway call
        order_check = Order.objects.get(id=order.id)
        assert order_check.status == "Pending"
        time.sleep(0.1)
        return {
            'payment_id': 'pay_opt_123456789',
            'order_id': order_id,
            'amount': amount,
            'checkout_url': 'https://checkout.youpi.in/pay/pay_opt_123456789',
            'raw': {'id': 'pay_opt_123456789'}
        }

    with patch('apps.payments.views.YouPIClient.create_session', side_effect=mock_create_session):
        resp = client.post('/api/v1/payments/youpipg/create-session/', {
            'order_number': order.order_number
        })
        assert resp.status_code == 201
        assert resp.data['payment_id'] == 'pay_opt_123456789'
        assert resp.data['status'] == 'INITIATED'

    assert captured_phone == ["+919876543210"]

    # Verify payment record was created
    payment = Payment.objects.get(order=order)
    assert payment.gateway_payment_id == 'pay_opt_123456789'
    assert payment.status == 'INITIATED'


@pytest.mark.django_db(transaction=True)
def test_optimistic_session_creation_aborts_if_order_cancelled_during_call():
    user = User.objects.create_user(
        email="customer2@example.com",
        password="ValidPassword123!",
        phone="+919876543211"
    )
    order = Order.objects.create(
        order_number="JY-ORD-2026-OPT2",
        user=user,
        status="Pending",
        subtotal=Decimal("1000.00"),
        tax_amount=Decimal("180.00"),
        shipping_amount=Decimal("50.00"),
        total_amount=Decimal("1230.00"),
        payment_status="Pending"
    )

    client = APIClient()
    client.force_authenticate(user=user)

    def mock_create_session(order_id, amount, currency, customer_name, customer_email, customer_phone, idempotency_key):
        # Simulate concurrent cancellation of the order while gateway is thinking
        Order.objects.filter(id=order.id).update(status='Cancelled')
        return {
            'payment_id': 'pay_opt_999999999',
            'order_id': order_id,
            'amount': amount,
            'checkout_url': 'https://checkout.youpi.in/pay/pay_opt_999999999',
            'raw': {'id': 'pay_opt_999999999'}
        }

    with patch('apps.payments.views.YouPIClient.create_session', side_effect=mock_create_session):
        resp = client.post('/api/v1/payments/youpipg/create-session/', {
            'order_number': order.order_number
        })
        assert resp.status_code == 409
        assert "Order state changed" in resp.data['error']
