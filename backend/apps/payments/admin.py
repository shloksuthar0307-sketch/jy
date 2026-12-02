from django.contrib import admin
from .models import (
    Payment,
    PaymentAuditLog,
    WebhookDelivery,
    RefundRecord,
    PaymentAdminAuditLog,
    GatewayAccountConfig
)


class PaymentAuditLogInLine(admin.TabularInline):
    model = PaymentAuditLog
    extra = 0
    can_delete = False
    readonly_fields = ('action', 'from_status', 'to_status', 'actor', 'notes', 'timestamp')


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = (
        'order',
        'provider',
        'amount',
        'currency',
        'status',
        'settlement_state',
        'reconciliation_status',
        'utr_number',
        'webhook_verified',
        'created_at'
    )
    list_filter = ('provider', 'status', 'settlement_state', 'reconciliation_status', 'webhook_verified')
    search_fields = ('order__order_number', 'gateway_payment_id', 'utr_number', 'idempotency_key')
    readonly_fields = ('id', 'created_at', 'updated_at', 'raw_response')
    inlines = [PaymentAuditLogInLine]


@admin.register(WebhookDelivery)
class WebhookDeliveryAdmin(admin.ModelAdmin):
    list_display = (
        'delivery_id',
        'event',
        'payment_id',
        'order_id',
        'signature_verified',
        'processed',
        'received_at'
    )
    list_filter = ('event', 'signature_verified', 'processed', 'received_at')
    search_fields = ('delivery_id', 'order_id', 'payment_id')
    readonly_fields = ('id', 'delivery_id', 'received_at', 'payload')

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(PaymentAuditLog)
class PaymentAuditLogAdmin(admin.ModelAdmin):
    list_display = ('payment', 'action', 'from_status', 'to_status', 'actor', 'timestamp')
    list_filter = ('action', 'actor', 'timestamp')
    search_fields = ('payment__order__order_number', 'action', 'actor', 'notes')
    readonly_fields = ('id', 'payment', 'action', 'from_status', 'to_status', 'actor', 'notes', 'timestamp')

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(RefundRecord)
class RefundRecordAdmin(admin.ModelAdmin):
    list_display = ('id', 'order', 'payment', 'amount', 'status', 'refund_reference', 'requested_by', 'approved_by', 'created_at')
    list_filter = ('status', 'created_at')
    search_fields = ('order__order_number', 'refund_reference', 'reason', 'review_notes')
    readonly_fields = ('id', 'created_at', 'updated_at')


@admin.register(PaymentAdminAuditLog)
class PaymentAdminAuditLogAdmin(admin.ModelAdmin):
    list_display = ('action', 'target_resource_type', 'target_resource_id', 'admin_email', 'admin_role', 'timestamp')
    list_filter = ('action', 'target_resource_type', 'admin_role', 'timestamp')
    search_fields = ('admin_email', 'target_resource_id', 'reason', 'action')
    readonly_fields = ('id', 'admin', 'admin_email', 'admin_role', 'action', 'target_resource_type', 'target_resource_id', 'previous_state', 'new_state', 'ip_address', 'reason', 'timestamp')

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(GatewayAccountConfig)
class GatewayAccountConfigAdmin(admin.ModelAdmin):
    list_display = ('account_name', 'account_identifier', 'bank_name', 'provider_type', 'is_active', 'is_primary', 'connectivity_status', 'last_tested_at')
    list_filter = ('is_active', 'is_primary', 'provider_type', 'connectivity_status')
    search_fields = ('account_name', 'account_identifier', 'bank_name')
    readonly_fields = ('id', 'created_at', 'updated_at', 'last_tested_at')
