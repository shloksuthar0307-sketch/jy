from django.urls import path
from .views import ContactEnquiryCreateView, HealthCheckView

urlpatterns = [
    path('contact/', ContactEnquiryCreateView.as_view(), name='contact_enquiry'),
    path('health/', HealthCheckView.as_view(), name='health_check'),
]
