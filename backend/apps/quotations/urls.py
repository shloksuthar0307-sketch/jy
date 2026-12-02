from django.urls import path
from .views import (
    QuoteSubmitView, CustomerQuoteListView, CustomerQuoteDetailView,
    CustomerQuoteRespondView, AdminQuoteListView, AdminQuoteDetailView,
    AdminPrepareQuotationView, QuoteAttachmentDownloadView
)

urlpatterns = [
    path('', QuoteSubmitView.as_view(), name='quote_submit'),
    path('attachments/<uuid:pk>/download/', QuoteAttachmentDownloadView.as_view(), name='quote_attachment_download'),
    path('my-quotes/', CustomerQuoteListView.as_view(), name='customer_quotes'),
    path('my-quotes/<uuid:pk>/', CustomerQuoteDetailView.as_view(), name='customer_quote_detail'),
    path('my-quotes/<uuid:pk>/respond/', CustomerQuoteRespondView.as_view(), name='customer_quote_respond'),
    path('admin/quotes/', AdminQuoteListView.as_view(), name='admin_quote_list'),
    path('admin/quotes/<uuid:pk>/', AdminQuoteDetailView.as_view(), name='admin_quote_detail'),
    path('admin/quotes/<uuid:pk>/prepare/', AdminPrepareQuotationView.as_view(), name='admin_prepare_quotation'),
]
