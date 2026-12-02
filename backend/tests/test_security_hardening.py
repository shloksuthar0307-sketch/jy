import pytest
from django.conf import settings
from rest_framework.test import APIClient

from apps.core.views import PasswordResetConfirmView, SendVerificationEmailView, VerifyEmailView
from apps.orders.views import CustomerOrderCancelView
from apps.payments.views import CODConfirmView


@pytest.mark.django_db
def test_security_headers_middleware_emits_expected_headers():
    """Verify SecurityHeadersMiddleware emits modern protective headers."""
    client = APIClient()
    response = client.get('/api/v1/health/')
    assert response.status_code == 200

    assert 'Permissions-Policy' in response
    assert 'camera=()' in response['Permissions-Policy']
    assert 'microphone=()' in response['Permissions-Policy']
    assert 'geolocation=()' in response['Permissions-Policy']

    assert response.get('Cross-Origin-Opener-Policy') == 'same-origin'
    assert response.get('Cross-Origin-Resource-Policy') == 'same-site'
    assert response.get('X-Content-Type-Options') == 'nosniff'


def test_sensitive_endpoints_have_throttles_attached():
    """Verify sensitive auth and transaction endpoints have rate throttles configured."""
    endpoints = [
        PasswordResetConfirmView,
        SendVerificationEmailView,
        VerifyEmailView,
        CustomerOrderCancelView,
        CODConfirmView,
    ]
    for view_cls in endpoints:
        assert hasattr(view_cls, 'throttle_classes'), f"{view_cls.__name__} missing throttle_classes"
        assert len(view_cls.throttle_classes) > 0, f"{view_cls.__name__} has empty throttle_classes"


def test_baseline_security_settings_active():
    """Verify baseline protective settings are active."""
    assert getattr(settings, 'SECURE_CONTENT_TYPE_NOSNIFF', False) is True
    assert getattr(settings, 'X_FRAME_OPTIONS', None) == 'DENY'
    assert getattr(settings, 'SECURE_REFERRER_POLICY', None) == 'same-origin'
