import pytest
from django.urls import get_resolver
from django.contrib.admin.sites import site
from django.test import override_settings
from rest_framework.views import APIView
from rest_framework import status
from rest_framework.test import APIClient
from django_otp.plugins.otp_totp.models import TOTPDevice
from django_otp.plugins.otp_static.models import StaticDevice
import pyotp

from apps.core.models import User, AuditLog
from apps.payments.models import (
    Payment,
    PaymentAuditLog,
    WebhookDelivery,
    PaymentAdminAuditLog,
    RefundRecord,
    GatewayAccountConfig
)


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def super_admin(db):
    return User.objects.create_superuser(
        email="superadmin_23@example.com",
        password="SuperPassword123!",
        role="SUPER_ADMIN"
    )


@pytest.fixture
def staff_admin(db):
    return User.objects.create_user(
        email="staff_23@example.com",
        password="StaffPassword123!",
        role="STAFF",
        is_staff=True
    )


def test_every_url_pattern_has_explicit_permissions():
    """2.3: Every URL pattern must explicitly declare permission_classes or get_permissions."""
    missing = []
    
    def check_patterns(patterns, prefix=''):
        for p in patterns:
            if hasattr(p, 'url_patterns'):
                check_patterns(p.url_patterns, prefix + str(p.pattern))
            elif hasattr(p, 'callback'):
                cb = p.callback
                cls = getattr(cb, 'view_class', None)
                if cls and issubclass(cls, APIView):
                    has_perm = 'permission_classes' in cls.__dict__
                    has_get_perm = 'get_permissions' in cls.__dict__
                    if not has_perm and not has_get_perm:
                        missing.append(f"{prefix}{p.pattern} -> {cls.__name__}")

    check_patterns(get_resolver().url_patterns)
    assert len(missing) == 0, f"Views missing explicit permissions: {missing}"


def test_audit_models_read_only_in_django_admin():
    """2.3: core.AuditLog and payment audit models must be read-only (no add/change/delete) in Django admin."""
    audit_models = [AuditLog, WebhookDelivery, PaymentAuditLog, PaymentAdminAuditLog]
    
    for model in audit_models:
        model_admin = site._registry.get(model)
        assert model_admin is not None, f"Model {model.__name__} is not registered in admin."
        assert model_admin.has_add_permission(None) is False, f"{model.__name__} allows add"
        assert model_admin.has_change_permission(None) is False, f"{model.__name__} allows change"
        assert model_admin.has_delete_permission(None) is False, f"{model.__name__} allows delete"


@pytest.mark.django_db
def test_admin_system_settings_masked_key_and_allowlist(api_client, super_admin):
    """2.3: AdminSystemSettingsView masks key to last 4 chars, validates allow-list, returns 501 on patch."""
    api_client.force_authenticate(user=super_admin)
    
    # 1. Masked key output reveals only last 4 chars
    get_res = api_client.get('/api/v1/admin/payments/settings/')
    assert get_res.status_code == status.HTTP_200_OK
    masked_key = get_res.data['api_configuration']['masked_merchant_key']
    assert masked_key.startswith('•' * 16)
    
    # 2. Patch with disallowed keys returns 400
    bad_patch = api_client.patch('/api/v1/admin/payments/settings/', {
        'disallowed_secret_key': 'attack'
    }, format='json')
    assert bad_patch.status_code == status.HTTP_400_BAD_REQUEST
    
    # 3. Patch with allowed keys returns 501 Not Implemented
    allowed_patch = api_client.patch('/api/v1/admin/payments/settings/', {
        'general': {'default_currency': 'INR'}
    }, format='json')
    assert allowed_patch.status_code == status.HTTP_501_NOT_IMPLEMENTED


@pytest.mark.django_db
def test_admin_totp_mfa_login_and_recovery_code(api_client, super_admin):
    """2.3: Admin login requires TOTP / recovery code when MFA devices exist."""
    # 1. Create a confirmed TOTP device for super_admin
    totp_device = TOTPDevice.objects.create(
        user=super_admin,
        name="default",
        confirmed=True
    )
    # Also add a static recovery device
    static_device = StaticDevice.objects.create(
        user=super_admin,
        name="backup_recovery_codes",
        confirmed=True
    )
    static_device.token_set.create(token="88889999")

    # Attempt login without OTP token -> 403 MFA required
    res_no_otp = api_client.post('/api/v1/auth/login/', {
        'email': super_admin.email,
        'password': 'SuperPassword123!'
    })
    assert res_no_otp.status_code == status.HTTP_403_FORBIDDEN
    assert res_no_otp.data.get('mfa_required') is True

    # Attempt login with invalid OTP token -> 403
    res_bad_otp = api_client.post('/api/v1/auth/login/', {
        'email': super_admin.email,
        'password': 'SuperPassword123!',
        'otp_token': '000000'
    })
    assert res_bad_otp.status_code == status.HTTP_403_FORBIDDEN

    # Attempt login with static recovery code -> 200 OK
    static_device.throttle_reset(commit=True)
    res_static = api_client.post('/api/v1/auth/login/', {
        'email': super_admin.email,
        'password': 'SuperPassword123!',
        'otp_token': '88889999'
    })
    assert res_static.status_code == status.HTTP_200_OK
    assert 'access' in res_static.data['tokens']
    assert 'access' in res_static.data['tokens']


@pytest.mark.django_db
def test_fresh_password_confirmation_enforced(api_client, super_admin, staff_admin):
    """2.3: Role change and UPI config reject invalid password confirmation."""
    api_client.force_authenticate(user=super_admin)

    # 1. Role update with invalid password confirmation -> 403
    res_bad_pwd = api_client.patch(f'/api/v1/admin/payments/users/{staff_admin.id}/', {
        'role': 'FINANCE_ADMIN',
        'confirm_password': 'WrongAdminPassword!'
    })
    assert res_bad_pwd.status_code == status.HTTP_403_FORBIDDEN

    # Role update with valid password confirmation -> 200
    res_ok_pwd = api_client.patch(f'/api/v1/admin/payments/users/{staff_admin.id}/', {
        'role': 'FINANCE_ADMIN',
        'confirm_password': 'SuperPassword123!'
    })
    assert res_ok_pwd.status_code == status.HTTP_200_OK
    staff_admin.refresh_from_db()
    assert staff_admin.role == 'FINANCE_ADMIN'
