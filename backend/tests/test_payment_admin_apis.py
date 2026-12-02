from decimal import Decimal
import pytest
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from apps.orders.models import Order
from apps.payments.models import (
    Payment,
    PaymentAuditLog,
    WebhookDelivery,
    RefundRecord,
    PaymentAdminAuditLog,
    GatewayAccountConfig
)

User = get_user_model()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def super_admin(db):
    user = User.objects.create_user(
        email='superadmin@jyotiengineering.com',
        password='StrongPassword123!',
        role='SUPER_ADMIN',
        first_name='Super',
        last_name='Admin'
    )
    user.is_staff = True
    user.is_superuser = True
    user.save()
    return user


@pytest.fixture
def payment_admin(db):
    user = User.objects.create_user(
        email='payadmin@jyotiengineering.com',
        password='StrongPassword123!',
        role='PAYMENT_ADMIN',
        first_name='Payment',
        last_name='Admin'
    )
    user.is_staff = True
    user.save()
    return user


@pytest.fixture
def finance_admin(db):
    user = User.objects.create_user(
        email='finance@jyotiengineering.com',
        password='StrongPassword123!',
        role='FINANCE_ADMIN',
        first_name='Finance',
        last_name='Admin'
    )
    user.is_staff = True
    user.save()
    return user


@pytest.fixture
def viewer_admin(db):
    user = User.objects.create_user(
        email='viewer@jyotiengineering.com',
        password='StrongPassword123!',
        role='VIEWER',
        first_name='Viewer',
        last_name='Admin'
    )
    user.is_staff = True
    user.save()
    return user


@pytest.fixture
def customer_user(db):
    return User.objects.create_user(
        email='customer@example.com',
        password='StrongPassword123!',
        role='CUSTOMER',
        first_name='Valued',
        last_name='Customer'
    )


@pytest.fixture
def sample_orders_and_payments(db, customer_user):
    order1 = Order.objects.create(
        order_number='JY-TEST-001',
        user=customer_user,
        status='Confirmed',
        subtotal=Decimal('5000.00'),
        tax_amount=Decimal('900.00'),
        shipping_amount=Decimal('100.00'),
        total_amount=Decimal('6000.00'),
        payment_status='Paid'
    )
    payment1 = Payment.objects.create(
        order=order1,
        provider='YOUPI_UPI',
        gateway_payment_id='pay_test_001',
        amount=Decimal('6000.00'),
        currency='INR',
        status='SUCCESS',
        settlement_state='RECONCILED',
        reconciliation_status='RECONCILED',
        utr_number='UTR123456789012'
    )
    payment1.log_audit('SESSION_CREATED', 'NONE', 'INITIATED', actor='system')
    payment1.log_audit('RECONCILED', 'OBSERVED_SUCCESS', 'SUCCESS', actor='webhook')

    order2 = Order.objects.create(
        order_number='JY-TEST-002',
        user=customer_user,
        status='Pending',
        subtotal=Decimal('2000.00'),
        total_amount=Decimal('2000.00'),
        payment_status='Pending'
    )
    payment2 = Payment.objects.create(
        order=order2,
        provider='YOUPI_UPI',
        gateway_payment_id='pay_test_002',
        amount=Decimal('2000.00'),
        currency='INR',
        status='OBSERVED_SUCCESS',
        settlement_state='NOT_RECONCILED',
        reconciliation_status='PENDING_BANK_RECONCILIATION',
        utr_number='UTR987654321098'
    )

    order3 = Order.objects.create(
        order_number='JY-TEST-003',
        user=customer_user,
        status='Confirmed',
        subtotal=Decimal('1500.00'),
        total_amount=Decimal('1500.00'),
        payment_status='COD Pending'
    )
    payment3 = Payment.objects.create(
        order=order3,
        provider='COD',
        amount=Decimal('1500.00'),
        currency='INR',
        status='INITIATED',
        settlement_state='UNSETTLED',
        reconciliation_status='PENDING'
    )

    webhook1 = WebhookDelivery.objects.create(
        delivery_id='deliv_test_001',
        event='RECONCILED',
        payment_id='pay_test_001',
        order_id='JY-TEST-001',
        signature_verified=True,
        processed=True,
        payload={'event': 'RECONCILED', 'orderId': 'JY-TEST-001', 'amount': '6000.00', 'settlementState': 'RECONCILED'}
    )

    webhook2 = WebhookDelivery.objects.create(
        delivery_id='deliv_test_002',
        event='OBSERVED_SUCCESS',
        payment_id='pay_test_002',
        order_id='JY-TEST-002',
        signature_verified=True,
        processed=False,
        payload={'event': 'OBSERVED_SUCCESS', 'orderId': 'JY-TEST-002', 'paymentId': 'pay_test_002', 'amount': '2000.00', 'settlementState': 'UNSETTLED'}
    )

    return {
        'order1': order1,
        'payment1': payment1,
        'order2': order2,
        'payment2': payment2,
        'order3': order3,
        'payment3': payment3,
        'webhook1': webhook1,
        'webhook2': webhook2,
    }


@pytest.mark.django_db
def test_admin_dashboard_stats_requires_admin(api_client, customer_user):
    # Unauthenticated
    resp = api_client.get('/api/v1/admin/payments/dashboard/')
    assert resp.status_code == status.HTTP_401_UNAUTHORIZED

    # Regular customer
    api_client.force_authenticate(user=customer_user)
    resp = api_client.get('/api/v1/admin/payments/dashboard/')
    assert resp.status_code == status.HTTP_403_FORBIDDEN


@pytest.mark.django_db
def test_admin_dashboard_real_data(api_client, super_admin, sample_orders_and_payments):
    api_client.force_authenticate(user=super_admin)
    resp = api_client.get('/api/v1/admin/payments/dashboard/')
    assert resp.status_code == status.HTTP_200_OK

    data = resp.data['stats']
    assert data['total_transactions'] == 3
    assert data['successful_reconciled_payments'] == 1
    assert data['total_reconciled_amount'] == '6000.00'
    assert data['cod_orders'] == 1
    assert data['cod_amount'] == '1500.00'
    assert float(data['payment_success_rate']) == 100.0


@pytest.mark.django_db
def test_transactions_filtering_and_csv_export(api_client, payment_admin, sample_orders_and_payments):
    api_client.force_authenticate(user=payment_admin)

    # List all
    resp = api_client.get('/api/v1/admin/payments/transactions/')
    assert resp.status_code == status.HTTP_200_OK
    assert resp.data['count'] == 3

    # Filter by provider
    resp = api_client.get('/api/v1/admin/payments/transactions/?provider=COD')
    assert resp.status_code == status.HTTP_200_OK
    assert resp.data['count'] == 1
    assert resp.data['results'][0]['order_number'] == 'JY-TEST-003'

    # Search by order number
    resp = api_client.get('/api/v1/admin/payments/transactions/?search=JY-TEST-001')
    assert resp.status_code == status.HTTP_200_OK
    assert resp.data['count'] == 1

    # CSV Export
    resp = api_client.get('/api/v1/admin/payments/transactions/?export=csv')
    assert resp.status_code == status.HTTP_200_OK
    assert resp['Content-Type'] == 'text/csv'
    content = resp.content.decode('utf-8')
    assert 'Transaction ID,Order ID,Customer Name' in content
    assert 'JY-TEST-001' in content


@pytest.mark.django_db
def test_transaction_detail_with_lifecycle(api_client, super_admin, sample_orders_and_payments):
    api_client.force_authenticate(user=super_admin)
    p1 = sample_orders_and_payments['payment1']

    resp = api_client.get(f'/api/v1/admin/payments/transactions/{p1.id}/')
    assert resp.status_code == status.HTTP_200_OK
    assert resp.data['order_number'] == 'JY-TEST-001'
    assert len(resp.data['lifecycle_events']) == 2
    actions = [e['action'] for e in resp.data['lifecycle_events']]
    assert 'SESSION_CREATED' in actions
    assert 'RECONCILED' in actions


@pytest.mark.django_db
def test_manual_reconciliation_workflow(api_client, payment_admin, viewer_admin, sample_orders_and_payments):
    p2 = sample_orders_and_payments['payment2']

    # Viewer role cannot reconcile
    api_client.force_authenticate(user=viewer_admin)
    resp = api_client.post(f'/api/v1/admin/payments/reconciliation/{p2.id}/reconcile/', {
        'status': 'RECONCILED',
        'settlement_reference': 'BANK-NEFT-99901'
    })
    assert resp.status_code == status.HTTP_403_FORBIDDEN

    # Payment admin can reconcile with valid reference
    api_client.force_authenticate(user=payment_admin)
    resp = api_client.post(f'/api/v1/admin/payments/reconciliation/{p2.id}/reconcile/', {
        'status': 'RECONCILED',
        'settlement_reference': 'BANK-NEFT-99901',
        'notes': 'Verified on ICICI corporate bank statement.'
    })
    assert resp.status_code == status.HTTP_200_OK
    p2.refresh_from_db()
    assert p2.status == 'SUCCESS'
    assert p2.settlement_state == 'RECONCILED'
    assert p2.reconciliation_status == 'RECONCILED'
    assert p2.settlement_reference == 'BANK-NEFT-99901'
    assert p2.order.payment_status == 'Paid'
    assert p2.order.status == 'Confirmed'

    # Check audit log was written
    audit = PaymentAdminAuditLog.objects.filter(target_resource_id=str(p2.id)).first()
    assert audit is not None
    assert audit.action == 'RECONCILE_RECONCILED'
    assert audit.admin_email == payment_admin.email


@pytest.mark.django_db
def test_webhook_safe_retry(api_client, payment_admin, sample_orders_and_payments):
    api_client.force_authenticate(user=payment_admin)
    w2 = sample_orders_and_payments['webhook2']
    assert w2.retry_count == 0

    resp = api_client.post(f'/api/v1/admin/payments/webhooks/{w2.delivery_id}/retry/', {
        'reason': 'Customer requested status refresh'
    })
    assert resp.status_code == status.HTTP_200_OK
    w2.refresh_from_db()
    assert w2.retry_count == 1
    assert w2.processed is True


@pytest.mark.django_db
def test_refund_manual_reconciliation_workflow(api_client, finance_admin, viewer_admin, sample_orders_and_payments):
    p1 = sample_orders_and_payments['payment1']

    # Viewer cannot request refund
    api_client.force_authenticate(user=viewer_admin)
    resp = api_client.post('/api/v1/admin/payments/refunds/', {
        'payment_id': str(p1.id),
        'amount': '1500.00',
        'reason': 'Customer requested partial cancellation of fabrication items.'
    })
    assert resp.status_code == status.HTTP_403_FORBIDDEN

    # Finance admin requests refund
    api_client.force_authenticate(user=finance_admin)
    resp = api_client.post('/api/v1/admin/payments/refunds/', {
        'payment_id': str(p1.id),
        'amount': '1500.00',
        'reason': 'Customer requested partial cancellation of fabrication items.'
    })
    assert resp.status_code == status.HTTP_201_CREATED
    refund_id = resp.data['id']

    # Approve refund (requires distinct approving admin)
    approving_admin = User.objects.create_user(
        email='superapprover@jyotiengineering.com',
        password='Password123!',
        role='SUPER_ADMIN'
    )
    approving_admin.is_staff = True
    approving_admin.save()
    api_client.force_authenticate(user=approving_admin)

    resp = api_client.post(f'/api/v1/admin/payments/refunds/{refund_id}/action/', {
        'action': 'APPROVE',
        'review_notes': 'Authorized by finance head.'
    })
    assert resp.status_code == status.HTTP_200_OK
    assert resp.data['status'] == 'APPROVED'

    # Cannot transition directly from APPROVED to COMPLETED (must be PROCESSING first)
    resp = api_client.post(f'/api/v1/admin/payments/refunds/{refund_id}/action/', {
        'action': 'COMPLETE',
        'refund_reference': 'REFUND-NEFT-881901'
    })
    assert resp.status_code == status.HTTP_409_CONFLICT

    # Transition APPROVED -> PROCESSING
    resp = api_client.post(f'/api/v1/admin/payments/refunds/{refund_id}/action/', {
        'action': 'PROCESS'
    })
    assert resp.status_code == status.HTTP_200_OK
    assert resp.data['status'] == 'PROCESSING'

    # Cannot complete without bank reference
    resp = api_client.post(f'/api/v1/admin/payments/refunds/{refund_id}/action/', {
        'action': 'COMPLETE'
    })
    assert resp.status_code == status.HTTP_400_BAD_REQUEST

    # Complete with bank reference
    resp = api_client.post(f'/api/v1/admin/payments/refunds/{refund_id}/action/', {
        'action': 'COMPLETE',
        'refund_reference': 'REFUND-NEFT-881901',
        'review_notes': 'Disbursed from ICICI current account.'
    })
    assert resp.status_code == status.HTTP_200_OK
    assert resp.data['status'] == 'COMPLETED'
    assert resp.data['refund_reference'] == 'REFUND-NEFT-881901'


@pytest.mark.django_db
def test_system_settings_masks_secrets(api_client, super_admin):
    api_client.force_authenticate(user=super_admin)
    resp = api_client.get('/api/v1/admin/payments/settings/')
    assert resp.status_code == status.HTTP_200_OK
    assert '•' in resp.data['api_configuration']['masked_merchant_key']
    assert '•' in resp.data['api_configuration']['masked_webhook_secret']


@pytest.mark.django_db
def test_system_health_probes(api_client, super_admin):
    api_client.force_authenticate(user=super_admin)
    resp = api_client.get('/api/v1/admin/payments/system-health/')
    assert resp.status_code == status.HTTP_200_OK
    assert 'services' in resp.data
    assert resp.data['services']['database']['status'] == 'HEALTHY'
    assert 'youpi_payment_api' in resp.data['services']


@pytest.mark.django_db
def test_rbac_admin_role_management(api_client, super_admin, viewer_admin):
    # Viewer cannot alter user roles
    api_client.force_authenticate(user=viewer_admin)
    resp = api_client.patch(f'/api/v1/admin/payments/users/{viewer_admin.id}/', {'role': 'SUPER_ADMIN'})
    assert resp.status_code == status.HTTP_403_FORBIDDEN

    # Super admin can update user role
    api_client.force_authenticate(user=super_admin)
    resp = api_client.patch(f'/api/v1/admin/payments/users/{viewer_admin.id}/', {'role': 'FINANCE_ADMIN'})
    assert resp.status_code == status.HTTP_200_OK
    viewer_admin.refresh_from_db()
    assert viewer_admin.role == 'FINANCE_ADMIN'
