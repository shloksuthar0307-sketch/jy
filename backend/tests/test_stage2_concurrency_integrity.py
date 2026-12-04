import uuid
from decimal import Decimal
from unittest.mock import patch

import pytest
from django.core.cache import cache
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.management import call_command
from django.db import IntegrityError
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from apps.core.models import Address, AuditLog, User
from apps.orders.models import Cart, CartItem, Order
from apps.payments.models import GatewayAccountConfig, Payment, RefundRecord, WebhookDelivery
from apps.products.models import Category, Product, ProductVariant
from apps.quotations.models import Quotation, QuotationItem, QuoteRequest


@pytest.mark.django_db
def test_checkout_savepoint_recovers_from_order_number_collision():
    user = User.objects.create_user(
        email='savepoint_checkout@example.com',
        password='ValidPassword123!',
        is_verified=True,
    )
    address = Address.objects.create(
        user=user,
        full_name='Savepoint Buyer',
        phone='9876543210',
        street_line1='Plot 1 GIDC',
        city='Ahmedabad',
        state='Gujarat',
        postal_code='382445',
        country='IN',
    )
    cat = Category.objects.create(name='Stage2 Cat', slug='stage2-cat')
    prod = Product.objects.create(
        category=cat,
        title='Mirror Unit',
        slug='mirror-unit-sp',
        sku='MU-SP-1',
        base_price=Decimal('500.00'),
        stock_quantity=10,
        track_inventory=True,
        is_active=True,
    )
    cart = Cart.objects.create(user=user)
    CartItem.objects.create(cart=cart, product=prod, quantity=1)

    orig_create = Order.objects.create
    calls = {'count': 0}

    def flaky_create(*args, **kwargs):
        calls['count'] += 1
        if calls['count'] == 1:
            raise IntegrityError('Simulated order_number collision')
        return orig_create(*args, **kwargs)

    client = APIClient()
    client.force_authenticate(user=user)
    with patch.object(Order.objects, 'create', side_effect=flaky_create):
        res = client.post('/api/v1/orders/checkout/', {'shipping_address_id': str(address.id)}, format='json')

    assert res.status_code == status.HTTP_201_CREATED
    assert calls['count'] == 2
    assert Order.objects.filter(user=user).count() == 1


@pytest.mark.django_db
def test_quote_accept_savepoint_recovers_from_order_number_collision():
    user = User.objects.create_user(
        email='savepoint_quote@example.com',
        password='ValidPassword123!',
        is_verified=True,
    )
    cat = Category.objects.create(name='Custom Mirrors', slug='custom-mirrors-sp')
    quote_req = QuoteRequest.objects.create(
        quote_number='JY-QR-2026-SP01',
        user=user,
        customer_name='Quote Buyer',
        customer_email=user.email,
        customer_phone='9876543210',
        category=cat,
        dimensions_text='100x200',
        project_location='Ahmedabad',
        status='Sent to Customer',
    )
    quotation = Quotation.objects.create(
        quote_request=quote_req,
        subtotal=Decimal('1000.00'),
        tax_amount=Decimal('180.00'),
        shipping_amount=Decimal('0.00'),
        total_amount=Decimal('1180.00'),
        valid_until=timezone.now().date() + timezone.timedelta(days=7),
    )
    QuotationItem.objects.create(
        quotation=quotation,
        description='Custom Glass',
        quantity=1,
        unit_price=Decimal('1000.00'),
        total_price=Decimal('1000.00'),
    )

    orig_create = Order.objects.create
    calls = {'count': 0}

    def flaky_create(*args, **kwargs):
        calls['count'] += 1
        if calls['count'] == 1:
            raise IntegrityError('Simulated quote order_number collision')
        return orig_create(*args, **kwargs)

    client = APIClient()
    client.force_authenticate(user=user)
    with patch.object(Order.objects, 'create', side_effect=flaky_create):
        res = client.post(f'/api/v1/quotes/my-quotes/{quote_req.id}/respond/', {'action': 'ACCEPT'}, format='json')

    assert res.status_code == status.HTTP_200_OK
    assert calls['count'] == 2
    quote_req.refresh_from_db()
    assert quote_req.status == 'Converted to Order'


@pytest.mark.django_db
def test_lock_ordering_order_before_payment_across_views():
    admin1 = User.objects.create_user(email='lock_admin1@example.com', password='ValidPassword123!', role='FINANCE_ADMIN')
    admin2 = User.objects.create_user(email='lock_admin2@example.com', password='ValidPassword123!', role='SUPER_ADMIN')
    customer = User.objects.create_user(email='lock_cust@example.com', password='ValidPassword123!', role='CUSTOMER')

    order = Order.objects.create(
        order_number='JY-ORD-LOCK-1',
        user=customer,
        status='Pending',
        subtotal=Decimal('1000.00'),
        total_amount=Decimal('1000.00'),
        payment_status='Pending',
    )
    payment = Payment.objects.create(
        order=order,
        provider='YOUPI_UPI',
        gateway_payment_id='pay_lock_1',
        amount=Decimal('1000.00'),
        status='INITIATED',
    )
    webhook = WebhookDelivery.objects.create(
        delivery_id='deliv_lock_1',
        event='RECONCILED',
        order_id=order.order_number,
        payment_id=payment.gateway_payment_id,
        signature_verified=True,
        payload={
            'event': 'RECONCILED',
            'orderId': order.order_number,
            'paymentId': payment.gateway_payment_id,
            'amount': '1000.00',
            'settlementState': 'RECONCILED',
            'utr': 'UTR_LOCK_1',
        },
        processed=False,
    )

    lock_seq = []
    orig_order_sfu = Order.objects.select_for_update
    orig_payment_sfu = Payment.objects.select_for_update

    def track_order_sfu(*args, **kwargs):
        lock_seq.append('Order')
        return orig_order_sfu(*args, **kwargs)

    def track_payment_sfu(*args, **kwargs):
        lock_seq.append('Payment')
        return orig_payment_sfu(*args, **kwargs)

    client = APIClient()
    client.force_authenticate(user=customer)

    # 1. YouPIStatusView
    lock_seq.clear()
    with patch('apps.payments.views.YouPIClient.get_status', return_value={
        'status': 'SUCCESS',
        'settlementState': 'RECONCILED',
        'paymentId': payment.gateway_payment_id,
        'amount': '1000.00',
        'utr': 'UTR_POLL_1',
    }), patch.object(Order.objects, 'select_for_update', side_effect=track_order_sfu), \
         patch.object(Payment.objects, 'select_for_update', side_effect=track_payment_sfu):
        res = client.get(f'/api/v1/payments/youpipg/status/{payment.gateway_payment_id}/')
    assert res.status_code == 200
    assert lock_seq == ['Order', 'Payment']

    # Reset for AdminManualReconcileActionView
    payment.status = 'INITIATED'
    payment.settlement_state = 'UNSETTLED'
    payment.reconciliation_status = 'PENDING'
    payment.save()
    order.status = 'Pending'
    order.payment_status = 'Pending'
    order.save()

    client.force_authenticate(user=admin2)
    lock_seq.clear()
    with patch.object(Order.objects, 'select_for_update', side_effect=track_order_sfu), \
         patch.object(Payment.objects, 'select_for_update', side_effect=track_payment_sfu):
        res = client.post(f'/api/v1/admin/payments/reconciliation/{payment.id}/reconcile/', {
            'status': 'RECONCILED',
            'settlement_reference': 'UTR_MANUAL_1',
        })
    assert res.status_code == 200
    assert lock_seq == ['Order', 'Payment']

    # Reset for AdminWebhookRetryView
    payment.status = 'INITIATED'
    payment.settlement_state = 'UNSETTLED'
    payment.reconciliation_status = 'PENDING'
    payment.save()
    order.status = 'Pending'
    order.payment_status = 'Pending'
    order.save()

    lock_seq.clear()
    with patch.object(Order.objects, 'select_for_update', side_effect=track_order_sfu), \
         patch.object(Payment.objects, 'select_for_update', side_effect=track_payment_sfu):
        res = client.post(f'/api/v1/admin/payments/webhooks/{webhook.delivery_id}/retry/', {})
    assert res.status_code == 200
    assert lock_seq == ['Order', 'Payment']

    # AdminRefundActionView
    refund = RefundRecord.objects.create(
        payment=payment,
        order=order,
        amount=Decimal('1000.00'),
        reason='Defective',
        status='REQUESTED',
        requested_by=admin1,
    )
    lock_seq.clear()
    with patch.object(Order.objects, 'select_for_update', side_effect=track_order_sfu), \
         patch.object(Payment.objects, 'select_for_update', side_effect=track_payment_sfu):
        res = client.post(f'/api/v1/admin/payments/refunds/{refund.id}/action/', {'action': 'APPROVE'})
    assert res.status_code == 200
    assert lock_seq == ['Order', 'Payment']


@pytest.mark.django_db
def test_negative_variant_price_rejected_and_cart_add_integrity_recovery():
    user = User.objects.create_user(email='negprice@example.com', password='ValidPassword123!')
    cat = Category.objects.create(name='Variant Cat', slug='variant-cat')
    prod = Product.objects.create(
        category=cat,
        title='Mirror Frame',
        slug='mirror-frame',
        sku='MF-1',
        base_price=Decimal('100.00'),
        stock_quantity=10,
        is_active=True,
    )
    bad_variant = ProductVariant.objects.create(
        product=prod,
        variant_name='Invalid Discount',
        sku='MF-1-BAD',
        price_adjustment=Decimal('-150.00'),
        stock_quantity=5,
    )
    good_variant = ProductVariant.objects.create(
        product=prod,
        variant_name='Standard',
        sku='MF-1-OK',
        price_adjustment=Decimal('50.00'),
        stock_quantity=5,
    )

    cart = Cart.objects.create(user=user)
    with pytest.raises(DjangoValidationError, match='greater than zero'):
        CartItem.objects.create(cart=cart, product=prod, variant=bad_variant, quantity=1)

    client = APIClient()
    client.force_authenticate(user=user)
    res_bad = client.post('/api/v1/cart/items/', {
        'product_id': str(prod.id),
        'variant_id': str(bad_variant.id),
        'quantity': 1,
    })
    assert res_bad.status_code == status.HTTP_400_BAD_REQUEST

    # Simulate concurrent IntegrityError during CartItem.objects.create
    CartItem.objects.create(cart=cart, product=prod, variant=good_variant, quantity=1)
    with patch('apps.orders.views.CartItem.objects.filter') as mock_filter:
        # First call returns empty queryset so code enters create() branch, where IntegrityError triggers recovery
        real_qs = CartItem.objects.filter(cart=cart, product=prod, variant=good_variant)
        empty_qs = CartItem.objects.none()
        mock_filter.side_effect = [empty_qs, empty_qs, real_qs]
        with patch.object(CartItem.objects, 'create', side_effect=IntegrityError('duplicate')):
            res_dup = client.post('/api/v1/cart/items/', {
                'product_id': str(prod.id),
                'variant_id': str(good_variant.id),
                'quantity': 2,
            })
    assert res_dup.status_code == status.HTTP_200_OK
    item = CartItem.objects.get(cart=cart, product=prod, variant=good_variant)
    assert item.quantity == 3


@pytest.mark.django_db
def test_checkout_deterministic_lock_sorting_and_user_lock():
    user = User.objects.create_user(email='detlock@example.com', password='ValidPassword123!', is_verified=True)
    address = Address.objects.create(
        user=user,
        full_name='Det Buyer',
        phone='9876543210',
        street_line1='Plot 2',
        city='Ahmedabad',
        state='Gujarat',
        postal_code='382445',
        country='IN',
    )
    cat = Category.objects.create(name='Det Cat', slug='det-cat')
    prod_a = Product.objects.create(
        category=cat, title='Prod A', slug='prod-a-det', sku='DET-A',
        base_price=Decimal('100.00'), stock_quantity=10, is_active=True,
    )
    prod_b = Product.objects.create(
        category=cat, title='Prod B', slug='prod-b-det', sku='DET-B',
        base_price=Decimal('200.00'), stock_quantity=10, is_active=True,
    )
    cart = Cart.objects.create(user=user)
    CartItem.objects.create(cart=cart, product=prod_b, quantity=1)
    CartItem.objects.create(cart=cart, product=prod_a, quantity=1)

    expected_order = sorted([str(prod_a.id), str(prod_b.id)])
    locked_product_ids = []
    orig_prod_sfu = Product.objects.select_for_update

    class TrackingQS:
        def __init__(self, qs):
            self._qs = qs
        def filter(self, **kwargs):
            if 'id' in kwargs:
                locked_product_ids.append(str(kwargs['id']))
            return self._qs.filter(**kwargs)

    client = APIClient()
    client.force_authenticate(user=user)
    with patch.object(User.objects, 'select_for_update', wraps=User.objects.select_for_update) as user_sfu, \
         patch.object(Product.objects, 'select_for_update', side_effect=lambda *a, **kw: TrackingQS(orig_prod_sfu(*a, **kw))):
        res = client.post('/api/v1/orders/checkout/', {'shipping_address_id': str(address.id)}, format='json')

    assert res.status_code == status.HTTP_201_CREATED
    assert user_sfu.called
    assert locked_product_ids == expected_order


@pytest.mark.django_db
def test_admin_mark_cod_paid_rejects_cancelled_and_logs_audit():
    admin = User.objects.create_user(email='cod_admin@example.com', password='ValidPassword123!', role='SUPPORT_ADMIN')
    cust = User.objects.create_user(email='cod_cust@example.com', password='ValidPassword123!')

    cancelled_order = Order.objects.create(
        order_number='JY-COD-CANCELLED', user=cust, status='Cancelled',
        subtotal=Decimal('500.00'), total_amount=Decimal('500.00'), payment_status='COD Pending',
    )
    Payment.objects.create(order=cancelled_order, provider='COD', amount=Decimal('500.00'), status='INITIATED')

    client = APIClient()
    client.force_authenticate(user=admin)
    res_bad = client.post(f'/api/v1/admin/orders/{cancelled_order.id}/mark-cod-paid/')
    assert res_bad.status_code == status.HTTP_409_CONFLICT

    active_order = Order.objects.create(
        order_number='JY-COD-ACTIVE', user=cust, status='Confirmed',
        subtotal=Decimal('500.00'), total_amount=Decimal('500.00'), payment_status='COD Pending',
    )
    Payment.objects.create(order=active_order, provider='COD', amount=Decimal('500.00'), status='INITIATED')

    res_ok = client.post(f'/api/v1/admin/orders/{active_order.id}/mark-cod-paid/')
    assert res_ok.status_code == status.HTTP_200_OK
    assert AuditLog.objects.filter(action='ORDER_COD_MARKED_PAID', object_id=str(active_order.id)).exists()


@pytest.mark.django_db
def test_failed_refund_does_not_block_retry_refund():
    finance = User.objects.create_user(email='fin_retry@example.com', password='ValidPassword123!', role='FINANCE_ADMIN')
    cust = User.objects.create_user(email='cust_retry@example.com', password='ValidPassword123!')
    order = Order.objects.create(
        order_number='JY-REF-RETRY', user=cust, status='Confirmed',
        subtotal=Decimal('1000.00'), total_amount=Decimal('1000.00'), payment_status='Paid',
    )
    payment = Payment.objects.create(
        order=order, provider='YOUPI_UPI', gateway_payment_id='pay_ref_retry',
        amount=Decimal('1000.00'), status='SUCCESS', settlement_state='RECONCILED', reconciliation_status='RECONCILED',
    )
    RefundRecord.objects.create(
        payment=payment, order=order, amount=Decimal('1000.00'),
        reason='First attempt failed', status='FAILED', requested_by=finance,
    )

    client = APIClient()
    client.force_authenticate(user=finance)
    res = client.post('/api/v1/admin/payments/refunds/', {
        'payment_id': str(payment.id),
        'amount': '1000.00',
        'reason': 'Retry after failed disbursement',
    })
    assert res.status_code == status.HTTP_201_CREATED


@pytest.mark.django_db
def test_youpi_session_lock_token_ownership_prevents_foreign_delete():
    user = User.objects.create_user(email='lock_tok@example.com', password='ValidPassword123!')
    order = Order.objects.create(
        order_number='JY-ORD-TOK-1', user=user, status='Pending',
        subtotal=Decimal('500.00'), total_amount=Decimal('500.00'), payment_status='Pending',
    )
    lock_key = f"youpi_session_lock:{order.order_number}"
    cache.delete(lock_key)

    def overwrite_lock(*args, **kwargs):
        # Simulate expiry and another worker acquiring the lock with a different token
        cache.set(lock_key, 'foreign-worker-token', timeout=15)
        return {
            'payment_id': 'pay_tok_1',
            'order_id': order.order_number,
            'amount': order.total_amount,
            'checkout_url': 'https://checkout.youpi.in/pay/pay_tok_1',
            'raw': {'id': 'pay_tok_1'},
        }

    client = APIClient()
    client.force_authenticate(user=user)
    with patch('apps.payments.views.YouPIClient.create_session', side_effect=overwrite_lock):
        res = client.post('/api/v1/payments/youpipg/create-session/', {'order_number': order.order_number})
    assert res.status_code == status.HTTP_201_CREATED
    assert cache.get(lock_key) == 'foreign-worker-token'
    cache.delete(lock_key)


@pytest.mark.django_db
def test_admin_upi_qr_get_is_read_only_and_duplicate_post_returns_409():
    super_admin = User.objects.create_superuser(
        email='upi_admin@example.com', password='ValidPassword123!', role='SUPER_ADMIN'
    )
    client = APIClient()
    client.force_authenticate(user=super_admin)

    assert GatewayAccountConfig.objects.count() == 0
    res_get = client.get('/api/v1/admin/payments/upi-qr/')
    assert res_get.status_code == status.HTTP_200_OK
    assert res_get.data['accounts'] == []
    assert GatewayAccountConfig.objects.count() == 0

    # Idempotent management command seeds default
    call_command('seed_default_upi_qr')
    assert GatewayAccountConfig.objects.count() == 1
    call_command('seed_default_upi_qr')
    assert GatewayAccountConfig.objects.count() == 1

    default_vpa = GatewayAccountConfig.objects.first().account_identifier
    res_dup = client.post('/api/v1/admin/payments/upi-qr/', {
        'account_identifier': default_vpa,
        'account_name': 'Duplicate VPA',
        'confirm_password': 'ValidPassword123!',
    }, format='json')
    assert res_dup.status_code == status.HTTP_409_CONFLICT
