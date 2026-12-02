from django.contrib import admin
from django_otp.admin import OTPAdminSite
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static

# Enforce OTP/TOTP two-factor verification on Django Admin Site
admin.site.__class__ = OTPAdminSite

urlpatterns = [
    path(settings.ADMIN_URL, admin.site.urls),
    path('api/v1/auth/', include('apps.core.urls')),
    path('api/v1/', include('apps.products.urls')),
    path('api/v1/quotes/', include('apps.quotations.urls')),
    path('api/v1/', include('apps.orders.urls')),
    path('api/v1/payments/', include('apps.payments.urls')),
    path('api/v1/admin/payments/', include('apps.payments.admin_urls')),
    path('api/v1/', include('apps.communications.urls')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)
