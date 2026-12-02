from django.urls import path, include
from .views import (
    CODConfirmView,
    YouPICreateSessionView,
    YouPIStatusView,
    YouPICancelSessionView,
    YouPIWebhookView,
    PaymentHistoryView,
    AdminPaymentMonitorView
)

urlpatterns = [
    # Cash on Delivery
    path('cod/confirm/', CODConfirmView.as_view(), name='cod_confirm'),

    # YouPI Sovereign UPI Gateway
    path('youpipg/create-session/', YouPICreateSessionView.as_view(), name='youpi_create_session'),
    path('youpipg/status/<str:payment_id>/', YouPIStatusView.as_view(), name='youpi_payment_status'),
    path('youpipg/cancel/', YouPICancelSessionView.as_view(), name='youpi_cancel_session'),
    path('youpipg/webhook/', YouPIWebhookView.as_view(), name='youpi_webhook'),

    # Customer & Admin History
    path('history/', PaymentHistoryView.as_view(), name='payment_history'),
    path('admin/monitor/', AdminPaymentMonitorView.as_view(), name='payment_admin_monitor'),

    # Professional Payment Gateway Admin Panel Endpoints
    path('admin/', include('apps.payments.admin_urls')),
]
