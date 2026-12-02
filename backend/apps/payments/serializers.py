from rest_framework import serializers
from .models import Payment, PaymentAuditLog, WebhookDelivery


class CODConfirmSerializer(serializers.Serializer):
    order_number = serializers.CharField(max_length=50)


class YouPICreateSessionSerializer(serializers.Serializer):
    order_number = serializers.CharField(max_length=50)
    idempotency_key = serializers.CharField(max_length=100, required=False, allow_blank=True)


class YouPICancelSessionSerializer(serializers.Serializer):
    order_number = serializers.CharField(max_length=50, required=False, allow_blank=True)
    payment_id = serializers.CharField(max_length=100, required=False, allow_blank=True)
    reason = serializers.CharField(max_length=255, required=False, allow_blank=True)

    def validate(self, attrs):
        if not attrs.get('order_number') and not attrs.get('payment_id'):
            raise serializers.ValidationError("Either order_number or payment_id is required.")
        return attrs


class PaymentAuditLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaymentAuditLog
        fields = ['id', 'action', 'from_status', 'to_status', 'actor', 'notes', 'timestamp']


class PaymentDetailSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source='order.order_number', read_only=True)
    order_status = serializers.CharField(source='order.status', read_only=True)
    audit_logs = PaymentAuditLogSerializer(many=True, read_only=True)

    class Meta:
        model = Payment
        fields = [
            'id',
            'order_number',
            'order_status',
            'provider',
            'gateway_payment_id',
            'gateway_session_id',
            'amount',
            'currency',
            'status',
            'settlement_state',
            'reconciliation_status',
            'utr_number',
            'webhook_verified',
            'expires_at',
            'failure_reason',
            'created_at',
            'updated_at',
            'audit_logs'
        ]


class WebhookDeliverySerializer(serializers.ModelSerializer):
    class Meta:
        model = WebhookDelivery
        fields = [
            'id',
            'delivery_id',
            'event',
            'payment_id',
            'order_id',
            'signature_verified',
            'received_at',
            'processed',
            'payload'
        ]
