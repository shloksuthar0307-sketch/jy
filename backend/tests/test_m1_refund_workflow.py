import pytest
from decimal import Decimal
from rest_framework.test import APIClient
from apps.core.models import User
from apps.orders.models import Order
from apps.payments.models import Payment, RefundRecord


@pytest.fixture
def refund_admins(db):
    admin1 = User.objects.create_user(
        email="finance1@example.com",
        password="TestPassword123!",
        role="FINANCE_ADMIN"
    )
    admin2 = User.objects.create_user(
        email="finance2@example.com",
        password="TestPassword123!",
        role="FINANCE_ADMIN"
    )
    customer = User.objects.create_user(
        email="buyer@example.com",
        password="TestPassword123!",
        role="CUSTOMER"
    )
    order = Order.objects.create(
        order_number="ORD-M1-REFUND-001",
        user=customer,
        status="Confirmed",
        payment_status="Paid",
        subtotal=Decimal("2000.00"),
        total_amount=Decimal("2000.00")
    )
    payment = Payment.objects.create(
        order=order,
        provider="YOUPI_UPI",
        gateway_payment_id="pay_m1_refund",
        amount=Decimal("2000.00"),
        status="SUCCESS",
        settlement_state="RECONCILED",
        reconciliation_status="RECONCILED"
    )
    return {
        "admin1": admin1,
        "admin2": admin2,
        "customer": customer,
        "order": order,
        "payment": payment
    }


@pytest.mark.django_db
def test_refund_workflow_transitions_and_dual_approval(refund_admins):
    """M1: Transition table (REQUESTED->APPROVED/REJECTED->PROCESSING->COMPLETED) and dual-approval enforcement."""
    admin1 = refund_admins["admin1"]
    admin2 = refund_admins["admin2"]
    payment = refund_admins["payment"]

    client1 = APIClient()
    client1.force_authenticate(user=admin1)

    client2 = APIClient()
    client2.force_authenticate(user=admin2)

    # 1. Create a refund request by admin1
    refund = RefundRecord.objects.create(
        payment=payment,
        order=payment.order,
        amount=Decimal("1000.00"),
        reason="Defective part",
        status="REQUESTED",
        requested_by=admin1
    )

    # 2. Cannot skip to COMPLETE directly (must return 409)
    res_direct_complete = client1.post(f"/api/v1/payments/admin/refunds/{refund.id}/action/", {
        "action": "COMPLETE",
        "refund_reference": "REFUND-12345"
    })
    assert res_direct_complete.status_code == 409

    # 3. Cannot skip to PROCESS directly (must return 409)
    res_direct_process = client1.post(f"/api/v1/payments/admin/refunds/{refund.id}/action/", {
        "action": "PROCESS"
    })
    assert res_direct_process.status_code == 409

    # 4. admin1 cannot approve their own requested refund (must return 409)
    res_self_approve = client1.post(f"/api/v1/payments/admin/refunds/{refund.id}/action/", {
        "action": "APPROVE"
    })
    assert res_self_approve.status_code == 409

    # 5. admin2 (different admin) approves -> status becomes APPROVED
    res_approve = client2.post(f"/api/v1/payments/admin/refunds/{refund.id}/action/", {
        "action": "APPROVE"
    })
    assert res_approve.status_code == 200
    refund.refresh_from_db()
    assert refund.status == "APPROVED"
    assert refund.approved_by == admin2

    # 6. Cannot jump from APPROVED directly to COMPLETE (must go through PROCESSING)
    res_approved_to_complete = client2.post(f"/api/v1/payments/admin/refunds/{refund.id}/action/", {
        "action": "COMPLETE",
        "refund_reference": "REFUND-12345"
    })
    assert res_approved_to_complete.status_code == 409

    # 7. APPROVED -> PROCESS
    res_process = client2.post(f"/api/v1/payments/admin/refunds/{refund.id}/action/", {
        "action": "PROCESS"
    })
    assert res_process.status_code == 200
    refund.refresh_from_db()
    assert refund.status == "PROCESSING"

    # 8. PROCESSING -> COMPLETE
    res_complete = client2.post(f"/api/v1/payments/admin/refunds/{refund.id}/action/", {
        "action": "COMPLETE",
        "refund_reference": "REFUND-12345"
    })
    assert res_complete.status_code == 200
    refund.refresh_from_db()
    assert refund.status == "COMPLETED"


@pytest.mark.django_db
def test_manual_reconcile_refuses_refunded_payment_or_cancelled_order(refund_admins):
    """M1: Manual reconcile must return 409 if payment is REFUNDED or order is Cancelled/Refunded."""
    admin1 = refund_admins["admin1"]
    payment = refund_admins["payment"]
    order = refund_admins["order"]

    client = APIClient()
    client.force_authenticate(user=admin1)

    # 1. When payment is REFUNDED
    payment.status = "REFUNDED"
    payment.save()

    res1 = client.post(f"/api/v1/payments/admin/reconciliation/{payment.id}/reconcile/", {
        "status": "RECONCILED",
        "settlement_reference": "BANK-UTR-999"
    })
    assert res1.status_code == 409

    # 2. When order is Cancelled
    payment.status = "INITIATED"
    payment.save()
    order.status = "Cancelled"
    order.save()

    res2 = client.post(f"/api/v1/payments/admin/reconciliation/{payment.id}/reconcile/", {
        "status": "RECONCILED",
        "settlement_reference": "BANK-UTR-999"
    })
    assert res2.status_code == 409
