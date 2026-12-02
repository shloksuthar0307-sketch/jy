import uuid
from django.db import models
from django.conf import settings


class Payment(models.Model):
    PROVIDER_CHOICES = (
        ('COD', 'Cash on Delivery'),
        ('BANK_TRANSFER', 'Direct Bank Transfer / NEFT'),
        ('YOUPI_UPI', 'YouPI UPI Gateway'),
    )

    STATUS_CHOICES = (
        ('INITIATED', 'Payment Initiated'),
        ('PENDING_VERIFICATION', 'Pending Verification'),
        ('OBSERVED_SUCCESS', 'Observed in Network (Unsettled)'),
        ('SUCCESS', 'Payment Verified & Captured'),
        ('FAILED', 'Payment Failed / Rejected'),
        ('EXPIRED', 'Payment Session Expired'),
        ('CANCELLED', 'Payment Cancelled'),
        ('REFUNDED', 'Payment Refunded'),
    )

    RECONCILIATION_CHOICES = (
        ('PENDING', 'Pending Reconciliation'),
        ('PENDING_BANK_RECONCILIATION', 'Observed - Awaiting Bank Settlement'),
        ('RECONCILED', 'Settled & Reconciled'),
        ('MANUAL_REVIEW', 'Manual Review Required'),
        ('FAILED', 'Reconciliation Failed'),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.OneToOneField('orders.Order', on_delete=models.CASCADE, related_name='payment')
    provider = models.CharField(max_length=20, choices=PROVIDER_CHOICES, default='COD', db_index=True)
    provider_order_id = models.CharField(max_length=100, blank=True, db_index=True)
    provider_payment_id = models.CharField(max_length=100, blank=True, db_index=True)
    gateway_payment_id = models.CharField(max_length=100, blank=True, db_index=True)
    gateway_session_id = models.CharField(max_length=100, blank=True, db_index=True)
    signature = models.CharField(max_length=255, blank=True)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    currency = models.CharField(max_length=10, default='INR')
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='INITIATED', db_index=True)
    settlement_state = models.CharField(max_length=50, default='UNSETTLED', db_index=True)
    reconciliation_status = models.CharField(
        max_length=50,
        choices=RECONCILIATION_CHOICES,
        default='PENDING',
        db_index=True
    )
    utr_number = models.CharField(max_length=100, blank=True, db_index=True)
    settlement_reference = models.CharField(max_length=100, blank=True, db_index=True)
    reconciled_at = models.DateTimeField(null=True, blank=True)
    reconciled_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reconciled_payments'
    )
    reconciliation_notes = models.TextField(blank=True)
    webhook_verified = models.BooleanField(default=False)
    idempotency_key = models.CharField(max_length=100, blank=True, null=True, unique=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    failure_reason = models.TextField(blank=True)
    raw_response = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Payment for {self.order.order_number}: ₹{self.amount} ({self.status}) [{self.settlement_state}]"

    def log_audit(self, action, from_status='', to_status='', actor='SYSTEM', notes=''):
        """Appends an immutable audit log entry for this payment state transition or event."""
        return self.audit_logs.create(
            action=action,
            from_status=from_status or self.status,
            to_status=to_status or self.status,
            actor=actor,
            notes=notes
        )


class PaymentAuditLog(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    payment = models.ForeignKey(Payment, on_delete=models.CASCADE, related_name='audit_logs')
    action = models.CharField(max_length=50)
    from_status = models.CharField(max_length=50, blank=True)
    to_status = models.CharField(max_length=50, blank=True)
    actor = models.CharField(max_length=150, default='SYSTEM')
    notes = models.TextField(blank=True)
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-timestamp']

    def __str__(self):
        return f"[{self.timestamp:%Y-%m-%d %H:%M:%S}] {self.payment_id}: {self.action} ({self.from_status} -> {self.to_status}) by {self.actor}"


class WebhookDelivery(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    delivery_id = models.CharField(max_length=100, unique=True, db_index=True)
    event = models.CharField(max_length=50, db_index=True)
    payment_id = models.CharField(max_length=100, blank=True, db_index=True)
    order_id = models.CharField(max_length=100, blank=True, db_index=True)
    signature_verified = models.BooleanField(default=False)
    payload = models.JSONField(default=dict, blank=True)
    received_at = models.DateTimeField(auto_now_add=True)
    processed = models.BooleanField(default=False)
    retry_count = models.PositiveIntegerField(default=0)
    error_message = models.TextField(blank=True)

    class Meta:
        ordering = ['-received_at']

    def __str__(self):
        return f"Webhook {self.delivery_id}: {self.event} (processed={self.processed}, verified={self.signature_verified})"


class RefundRecord(models.Model):
    STATUS_CHOICES = (
        ('REQUESTED', 'Requested'),
        ('UNDER_REVIEW', 'Under Review'),
        ('APPROVED', 'Approved for Settlement'),
        ('PROCESSING', 'Processing Disbursement'),
        ('COMPLETED', 'Completed & Settled'),
        ('FAILED', 'Disbursement Failed'),
        ('REJECTED', 'Rejected'),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    payment = models.ForeignKey(Payment, on_delete=models.CASCADE, related_name='refund_records')
    order = models.ForeignKey('orders.Order', on_delete=models.CASCADE, related_name='payment_refunds')
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    reason = models.TextField()
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='REQUESTED', db_index=True)
    refund_reference = models.CharField(max_length=100, blank=True, db_index=True)  # Bank UTR / NEFT reference
    requested_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='requested_refunds'
    )
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='approved_refunds'
    )
    review_notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Refund {self.id} for Order {self.order.order_number}: ₹{self.amount} ({self.status})"


class PaymentAdminAuditLog(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    admin = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='payment_admin_audit_logs'
    )
    admin_email = models.CharField(max_length=255, db_index=True)
    admin_role = models.CharField(max_length=50)
    action = models.CharField(max_length=100, db_index=True)
    target_resource_type = models.CharField(max_length=50, db_index=True)  # PAYMENT, REFUND, WEBHOOK, GATEWAY_CONFIG, RECONCILIATION, USER
    target_resource_id = models.CharField(max_length=100, db_index=True)
    previous_state = models.JSONField(default=dict, blank=True)
    new_state = models.JSONField(default=dict, blank=True)
    ip_address = models.CharField(max_length=50, blank=True)
    reason = models.TextField(blank=True)
    timestamp = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-timestamp']

    def __str__(self):
        return f"[{self.timestamp:%Y-%m-%d %H:%M:%S}] {self.action} on {self.target_resource_type}:{self.target_resource_id} by {self.admin_email}"


class GatewayAccountConfig(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    account_identifier = models.CharField(max_length=100, unique=True, db_index=True)  # e.g. jyotieng@okaxis
    account_name = models.CharField(max_length=150)
    bank_name = models.CharField(max_length=150, blank=True)
    provider_type = models.CharField(max_length=50, default='UPI_DIRECT')
    is_active = models.BooleanField(default=True, db_index=True)
    is_primary = models.BooleanField(default=False)
    qr_data_string = models.TextField(blank=True)
    last_tested_at = models.DateTimeField(null=True, blank=True)
    connectivity_status = models.CharField(max_length=50, default='CONFIGURED')
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-is_primary', '-created_at']

    def __str__(self):
        return f"{self.account_name} ({self.account_identifier}) [{'Active' if self.is_active else 'Disabled'}]"
