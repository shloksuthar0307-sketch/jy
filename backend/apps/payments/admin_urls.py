from django.urls import path
from .admin_views import (
    AdminPaymentDashboardView,
    AdminPaymentAnalyticsView,
    AdminPaymentTransactionsView,
    AdminPaymentTransactionDetailView,
    AdminWebhookMonitoringView,
    AdminWebhookRetryView,
    AdminPaymentReconciliationView,
    AdminManualReconcileActionView,
    AdminCustomerPaymentsView,
    AdminCustomerPaymentDetailView,
    AdminRefundsView,
    AdminRefundActionView,
    AdminUpiQrView,
    AdminUpiQrTestConnectivityView,
    AdminReportsView,
    AdminAuditLogsView,
    AdminSystemHealthView,
    AdminSystemSettingsView,
    AdminUserManagementView,
)

urlpatterns = [
    # Dashboard & Analytics
    path('dashboard/', AdminPaymentDashboardView.as_view(), name='admin_payment_dashboard'),
    path('analytics/', AdminPaymentAnalyticsView.as_view(), name='admin_payment_analytics'),

    # Transactions & Lifecycle
    path('transactions/', AdminPaymentTransactionsView.as_view(), name='admin_payment_transactions'),
    path('transactions/<str:pk>/', AdminPaymentTransactionDetailView.as_view(), name='admin_payment_transaction_detail'),

    # Webhooks
    path('webhooks/', AdminWebhookMonitoringView.as_view(), name='admin_payment_webhooks'),
    path('webhooks/<str:pk>/retry/', AdminWebhookRetryView.as_view(), name='admin_payment_webhook_retry'),

    # Reconciliation
    path('reconciliation/', AdminPaymentReconciliationView.as_view(), name='admin_payment_reconciliation'),
    path('reconciliation/<str:pk>/reconcile/', AdminManualReconcileActionView.as_view(), name='admin_payment_reconciliation_action'),

    # Customers
    path('customers/', AdminCustomerPaymentsView.as_view(), name='admin_payment_customers'),
    path('customers/<str:pk>/', AdminCustomerPaymentDetailView.as_view(), name='admin_payment_customer_detail'),

    # Refunds
    path('refunds/', AdminRefundsView.as_view(), name='admin_payment_refunds'),
    path('refunds/<str:pk>/action/', AdminRefundActionView.as_view(), name='admin_payment_refund_action'),

    # UPI QR Management
    path('upi-qr/', AdminUpiQrView.as_view(), name='admin_payment_upi_qr'),
    path('upi-qr/<str:pk>/', AdminUpiQrView.as_view(), name='admin_payment_upi_qr_detail'),
    path('upi-qr/test-connectivity/', AdminUpiQrTestConnectivityView.as_view(), name='admin_payment_upi_qr_test'),
    path('upi-qr/<str:pk>/test-connectivity/', AdminUpiQrTestConnectivityView.as_view(), name='admin_payment_upi_qr_test_single'),

    # Reports & Exports
    path('reports/', AdminReportsView.as_view(), name='admin_payment_reports'),

    # Audit Logs
    path('audit-logs/', AdminAuditLogsView.as_view(), name='admin_payment_audit_logs'),

    # System Health & Settings
    path('system-health/', AdminSystemHealthView.as_view(), name='admin_payment_system_health'),
    path('settings/', AdminSystemSettingsView.as_view(), name='admin_payment_settings'),

    # Admin User Roles (RBAC)
    path('users/', AdminUserManagementView.as_view(), name='admin_payment_users'),
    path('users/<str:pk>/', AdminUserManagementView.as_view(), name='admin_payment_user_detail'),
]
