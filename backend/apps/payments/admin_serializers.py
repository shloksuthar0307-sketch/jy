from rest_framework import serializers
from decimal import Decimal
from django.contrib.auth import get_user_model
from .models import (
    Payment,
    PaymentAuditLog,
    WebhookDelivery,
    RefundRecord,
    PaymentAdminAuditLog,
    GatewayAccountConfig
)

User = get_user_model()


class PaymentAuditLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaymentAuditLog
        fields = ('id', 'action', 'from_status', 'to_status', 'actor', 'notes', 'timestamp')


class PaymentAdminTransactionSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source='order.order_number', read_only=True)
    customer_name = serializers.SerializerMethodField()
    customer_email = serializers.SerializerMethodField()
    customer_id = serializers.SerializerMethodField()
    payment_method = serializers.CharField(source='provider', read_only=True)
    lifecycle_events = PaymentAuditLogSerializer(source='audit_logs', many=True, read_only=True)

    class Meta:
        model = Payment
        fields = (
            'id',
            'order_id',
            'order_number',
            'customer_id',
            'customer_name',
            'customer_email',
            'provider',
            'payment_method',
            'amount',
            'currency',
            'utr_number',
            'gateway_payment_id',
            'gateway_session_id',
            'provider_order_id',
            'provider_payment_id',
            'status',
            'settlement_state',
            'reconciliation_status',
            'settlement_reference',
            'webhook_verified',
            'idempotency_key',
            'expires_at',
            'failure_reason',
            'reconciliation_notes',
            'reconciled_at',
            'created_at',
            'updated_at',
            'lifecycle_events',
        )

    def get_customer_name(self, obj):
        user = obj.order.user
        full = f"{user.first_name} {user.last_name}".strip()
        return full or user.email

    def get_customer_email(self, obj):
        return obj.order.user.email

    def get_customer_id(self, obj):
        return str(obj.order.user.id)


class PaymentDetailAdminSerializer(PaymentAdminTransactionSerializer):
    order_details = serializers.SerializerMethodField()
    webhook_deliveries = serializers.SerializerMethodField()
    refunds = serializers.SerializerMethodField()

    class Meta(PaymentAdminTransactionSerializer.Meta):
        fields = PaymentAdminTransactionSerializer.Meta.fields + (
            'order_details',
            'webhook_deliveries',
            'refunds',
            'raw_response',
        )

    def get_order_details(self, obj):
        order = obj.order
        items = []
        for item in order.items.select_related('product').all():
            items.append({
                'id': str(item.id),
                'product_title': item.title_snapshot or (item.product.title if item.product else 'Fabricated Product'),
                'sku': item.sku_snapshot,
                'quantity': item.quantity,
                'unit_price': str(item.unit_price),
                'total_price': str(item.total_price),
            })
        return {
            'id': str(order.id),
            'order_number': order.order_number,
            'status': order.status,
            'payment_status': order.payment_status,
            'subtotal': str(order.subtotal),
            'tax_amount': str(order.tax_amount),
            'shipping_amount': str(order.shipping_amount),
            'total_amount': str(order.total_amount),
            'shipping_address': order.shipping_address_snapshot,
            'billing_address': order.billing_address_snapshot,
            'items': items,
            'created_at': order.created_at,
        }

    def get_webhook_deliveries(self, obj):
        deliveries = WebhookDelivery.objects.filter(
            order_id=obj.order.order_number
        ).order_by('-received_at')[:10]
        return WebhookAdminSerializer(deliveries, many=True).data

    def get_refunds(self, obj):
        records = obj.refund_records.all().order_by('-created_at')
        return RefundRecordSerializer(records, many=True).data


class WebhookAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = WebhookDelivery
        fields = (
            'id',
            'delivery_id',
            'event',
            'payment_id',
            'order_id',
            'signature_verified',
            'processed',
            'retry_count',
            'error_message',
            'payload',
            'received_at',
        )


class RefundRecordSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source='order.order_number', read_only=True)
    customer_email = serializers.CharField(source='order.user.email', read_only=True)
    requested_by_email = serializers.CharField(source='requested_by.email', read_only=True, default='')
    approved_by_email = serializers.CharField(source='approved_by.email', read_only=True, default='')

    class Meta:
        model = RefundRecord
        fields = (
            'id',
            'payment_id',
            'order_id',
            'order_number',
            'customer_email',
            'amount',
            'reason',
            'status',
            'refund_reference',
            'requested_by_email',
            'approved_by_email',
            'review_notes',
            'created_at',
            'updated_at',
        )


class RefundCreateSerializer(serializers.Serializer):
    payment_id = serializers.UUIDField()
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal('1.00'))
    reason = serializers.CharField(min_length=5, max_length=1000)


class RefundActionSerializer(serializers.Serializer):
    action = serializers.ChoiceField(choices=['APPROVE', 'REJECT', 'PROCESS', 'COMPLETE'])
    refund_reference = serializers.CharField(required=False, allow_blank=True, max_length=100)
    review_notes = serializers.CharField(required=False, allow_blank=True, max_length=1000)

    def validate(self, attrs):
        action = attrs.get('action')
        ref = attrs.get('refund_reference', '').strip()
        if action == 'COMPLETE' and not ref:
            raise serializers.ValidationError({'refund_reference': 'A bank UTR / NEFT reference is mandatory to complete a refund disbursement.'})
        return attrs


class ReconciliationActionSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=['RECONCILED', 'MANUAL_REVIEW', 'FAILED'])
    settlement_reference = serializers.CharField(required=False, allow_blank=True, max_length=100)
    notes = serializers.CharField(required=False, allow_blank=True, max_length=1000)

    def validate(self, attrs):
        st = attrs.get('status')
        ref = attrs.get('settlement_reference', '').strip()
        if st == 'RECONCILED' and not ref:
            raise serializers.ValidationError({'settlement_reference': 'Settlement reference / Bank UTR is required to confirm reconciliation.'})
        return attrs


class GatewayAccountConfigSerializer(serializers.ModelSerializer):
    class Meta:
        model = GatewayAccountConfig
        fields = (
            'id',
            'account_identifier',
            'account_name',
            'bank_name',
            'provider_type',
            'is_active',
            'is_primary',
            'qr_data_string',
            'last_tested_at',
            'connectivity_status',
            'metadata',
            'created_at',
            'updated_at',
        )


class PaymentAdminAuditLogSerializer(serializers.ModelSerializer):
    admin_id = serializers.CharField(source='admin.id', read_only=True, default='')

    class Meta:
        model = PaymentAdminAuditLog
        fields = (
            'id',
            'admin_id',
            'admin_email',
            'admin_role',
            'action',
            'target_resource_type',
            'target_resource_id',
            'previous_state',
            'new_state',
            'ip_address',
            'reason',
            'timestamp',
        )


class AdminUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = (
            'id',
            'email',
            'first_name',
            'last_name',
            'role',
            'is_active',
            'is_staff',
            'is_verified',
            'created_at',
            'last_login',
        )


class AdminUserRoleUpdateSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=[
        ('SUPER_ADMIN', 'Super Administrator'),
        ('PAYMENT_ADMIN', 'Payment Administrator'),
        ('FINANCE_ADMIN', 'Finance Administrator'),
        ('SUPPORT_ADMIN', 'Support Administrator'),
        ('VIEWER', 'Viewer (Read-Only)'),
    ])
