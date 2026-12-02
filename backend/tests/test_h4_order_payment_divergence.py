import pytest
from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch
from django.utils import timezone
from django.core.management import call_command
from rest_framework.test import APIClient
from apps.core.models import User
from apps.orders.models import Order
from apps.payments.models import Payment


@pytest.fixture
def test_user(db):
    return User.objects.create_user(
        email="customer_h4@example.com",
        password="ValidPassword123!",
        phone="+919876543210"
    )


@pytest.mark.django_db
def test_customer_order_cancel_refuses_active_payment(test_user):
    """CustomerOrderCancelView must return 409 when payment is OBSERVED_SUCCESS, PENDING_VERIFICATION, or SUCCESS."""
    client = APIClient()
    client.force_authenticate(user=test_user)

    for status_to_test in ('OBSERVED_SUCCESS', 'PENDING_VERIFICATION', 'SUCCESS'):
        order = Order.objects.create(
            user=test_user,
            order_number=f"ORD-H4-CANCEL-{status_to_test}",
            subtotal=Decimal("1000.00"),
            total_amount=Decimal("1000.00"),
            status="Pending"
        )
        payment = Payment.objects.create(
            order=order,
            provider="YOUPI_UPI",
            gateway_payment_id=f"pay_h4_{status_to_test}",
            amount=Decimal("1000.00"),
            status=status_to_test
        )

        res = client.post(f"/api/v1/orders/{order.order_number}/cancel/")
        assert res.status_code == 409, f"Expected 409 for payment status {status_to_test}, got {res.status_code}"
        order.refresh_from_db()
        assert order.status == "Pending"


@pytest.mark.django_db
def test_cod_confirm_refuses_active_payment_or_non_cod_overwrite(test_user):
    """CODConfirmView must return 409 when payment is active, and must not overwrite non-COD payment."""
    client = APIClient()
    client.force_authenticate(user=test_user)

    # 1. Non-COD payment exists (e.g. INITIATED YOUPI_UPI payment)
    order1 = Order.objects.create(
        user=test_user,
        order_number="ORD-H4-COD-1",
        subtotal=Decimal("1000.00"),
        total_amount=Decimal("1000.00"),
        status="Pending"
    )
    Payment.objects.create(
        order=order1,
        provider="YOUPI_UPI",
        gateway_payment_id="pay_h4_youpi",
        amount=Decimal("1000.00"),
        status="INITIATED"
    )

    res1 = client.post("/api/v1/payments/cod/confirm/", {"order_number": order1.order_number})
    assert res1.status_code == 409
    p1 = Payment.objects.get(order=order1)
    assert p1.provider == "YOUPI_UPI"  # Not overwritten!

    # 2. Payment is OBSERVED_SUCCESS
    order2 = Order.objects.create(
        user=test_user,
        order_number="ORD-H4-COD-2",
        subtotal=Decimal("1000.00"),
        total_amount=Decimal("1000.00"),
        status="Pending"
    )
    Payment.objects.create(
        order=order2,
        provider="COD",
        amount=Decimal("1000.00"),
        status="OBSERVED_SUCCESS"
    )

    res2 = client.post("/api/v1/payments/cod/confirm/", {"order_number": order2.order_number})
    assert res2.status_code == 409


@pytest.mark.django_db
def test_youpi_cancel_session_refuses_active_payment(test_user):
    """YouPICancelSessionView must return 409 when payment is OBSERVED_SUCCESS or PENDING_VERIFICATION."""
    client = APIClient()
    client.force_authenticate(user=test_user)

    for status_to_test in ('OBSERVED_SUCCESS', 'PENDING_VERIFICATION'):
        order = Order.objects.create(
            user=test_user,
            order_number=f"ORD-H4-SESS-{status_to_test}",
            subtotal=Decimal("1000.00"),
            total_amount=Decimal("1000.00"),
            status="Pending"
        )
        payment = Payment.objects.create(
            order=order,
            provider="YOUPI_UPI",
            gateway_payment_id=f"pay_h4_sess_{status_to_test}",
            amount=Decimal("1000.00"),
            status=status_to_test
        )

        res = client.post("/api/v1/payments/youpipg/cancel/", {
            "payment_id": payment.gateway_payment_id,
            "reason": "Customer cancellation attempt"
        })
        assert res.status_code == 409, f"Expected 409 for {status_to_test}, got {res.status_code}"
        payment.refresh_from_db()
        assert payment.status == status_to_test


@pytest.mark.django_db
def test_cancel_stale_orders_skips_active_and_cancels_gateway_session(test_user):
    """cancel_stale_orders must skip orders whose payment is not INITIATED/FAILED/EXPIRED, and cancel session on gateway."""
    stale_time = timezone.now() - timedelta(minutes=60)

    # Order 1: OBSERVED_SUCCESS -> must be skipped!
    order_observed = Order.objects.create(
        user=test_user,
        order_number="ORD-H4-STALE-OBSERVED",
        subtotal=Decimal("1000.00"),
        total_amount=Decimal("1000.00"),
        status="Pending",
        payment_status="Pending"
    )
    Order.objects.filter(id=order_observed.id).update(created_at=stale_time)
    Payment.objects.create(
        order=order_observed,
        provider="YOUPI_UPI",
        gateway_payment_id="pay_stale_observed",
        amount=Decimal("1000.00"),
        status="OBSERVED_SUCCESS"
    )

    # Order 2: INITIATED -> must be cancelled, and gateway session cancelled
    order_initiated = Order.objects.create(
        user=test_user,
        order_number="ORD-H4-STALE-INITIATED",
        subtotal=Decimal("1000.00"),
        total_amount=Decimal("1000.00"),
        status="Pending",
        payment_status="Pending"
    )
    Order.objects.filter(id=order_initiated.id).update(created_at=stale_time)
    payment_initiated = Payment.objects.create(
        order=order_initiated,
        provider="YOUPI_UPI",
        gateway_payment_id="pay_stale_init",
        amount=Decimal("1000.00"),
        status="INITIATED"
    )

    with patch("apps.payments.youpi_adapter.YouPIClient.cancel_session") as mock_cancel:
        mock_cancel.return_value = True
        call_command("cancel_stale_orders", minutes=30)

        # Order 1 must NOT be cancelled
        order_observed.refresh_from_db()
        assert order_observed.status == "Pending"

        # Order 2 MUST be cancelled and gateway session cancellation called
        order_initiated.refresh_from_db()
        assert order_initiated.status == "Cancelled"
        mock_cancel.assert_called_once_with("pay_stale_init", reason="Cancelled due to stale pending order timeout")
