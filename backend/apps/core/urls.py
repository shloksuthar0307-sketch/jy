from django.urls import path
from .views import (
    RegisterView, LoginView, CustomTokenRefreshView, LogoutView, PasswordChangeView,
    ProfileView, AddressListCreateView, AddressDetailView, AdminAnalyticsView,
    PasswordResetRequestView, PasswordResetConfirmView, SendVerificationEmailView, VerifyEmailView,
    UserDataExportView
)

urlpatterns = [
    path('register/', RegisterView.as_view(), name='auth_register'),
    path('login/', LoginView.as_view(), name='auth_login'),
    path('logout/', LogoutView.as_view(), name='auth_logout'),
    path('token/refresh/', CustomTokenRefreshView.as_view(), name='token_refresh'),
    path('password/change/', PasswordChangeView.as_view(), name='auth_password_change'),
    path('password/reset/', PasswordResetRequestView.as_view(), name='auth_password_reset'),
    path('password/reset/confirm/', PasswordResetConfirmView.as_view(), name='auth_password_reset_confirm'),
    path('verify-email/request/', SendVerificationEmailView.as_view(), name='auth_verify_email_request'),
    path('verify-email/', VerifyEmailView.as_view(), name='auth_verify_email'),
    path('profile/', ProfileView.as_view(), name='auth_profile'),
    path('profile/export/', UserDataExportView.as_view(), name='auth_profile_export'),
    path('addresses/', AddressListCreateView.as_view(), name='address_list_create'),
    path('addresses/<uuid:pk>/', AddressDetailView.as_view(), name='address_detail'),
    path('admin/analytics/', AdminAnalyticsView.as_view(), name='admin_analytics'),
]
