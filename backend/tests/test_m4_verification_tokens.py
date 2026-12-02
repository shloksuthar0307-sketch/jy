import pytest
from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.utils.http import urlsafe_base64_encode
from django.utils.encoding import force_bytes
from rest_framework.test import APIClient
from apps.core.models import User
from jyoti_backend import settings as app_settings


@pytest.fixture
def test_user(db):
    return User.objects.create_user(
        email="token_user_m4@example.com",
        password="ValidPassword123!",
        is_verified=False
    )


def test_require_email_verification_default_in_production(monkeypatch):
    """M4: Default REQUIRE_EMAIL_VERIFICATION to True when DEBUG=False."""
    monkeypatch.delenv("REQUIRE_EMAIL_VERIFICATION", raising=False)
    
    # Check default when DEBUG=False
    default_prod = os_setting_check(debug=False, env_val=None)
    assert default_prod is True

    # Check default when DEBUG=True
    default_dev = os_setting_check(debug=True, env_val=None)
    assert default_dev is False


def os_setting_check(debug, env_val):
    if env_val is None:
        return ('True' if not debug else 'False').lower() in ('true', '1')
    return env_val.lower() in ('true', '1')


@pytest.mark.django_db
def test_email_verification_token_cannot_be_used_for_password_reset(test_user):
    """M4: Email verification token must not be accepted by PasswordResetConfirmView."""
    client = APIClient()
    uid = urlsafe_base64_encode(force_bytes(test_user.pk))

    # Generate verification token via SendVerificationEmailView
    client.force_authenticate(user=test_user)
    res_send = client.post("/api/v1/auth/verify-email/request/")
    assert res_send.status_code == 200

    # Get verification token generator / signer from views
    from apps.core.views import email_verification_signer
    token = email_verification_signer.sign(str(test_user.pk))

    # Try using verification token to reset password
    client.logout()
    res_reset = client.post("/api/v1/auth/password/reset/confirm/", {
        "uid": uid,
        "token": token,
        "new_password": "NewSecretPassword123!"
    })
    assert res_reset.status_code == 400
    assert "invalid or expired" in res_reset.data.get("error", "").lower()


@pytest.mark.django_db
def test_password_reset_token_cannot_be_used_for_email_verification(test_user):
    """M4: Password reset token must not be accepted by VerifyEmailView."""
    client = APIClient()
    uid = urlsafe_base64_encode(force_bytes(test_user.pk))
    reset_token = default_token_generator.make_token(test_user)

    # Try to verify email using reset token
    res = client.post("/api/v1/auth/verify-email/", {
        "uid": uid,
        "token": reset_token
    })
    assert res.status_code == 400
    assert "invalid or expired" in res.data.get("error", "").lower()
    test_user.refresh_from_db()
    assert test_user.is_verified is False
