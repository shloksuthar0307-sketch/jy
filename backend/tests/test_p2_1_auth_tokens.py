import uuid
import pytest
from django.contrib.auth.tokens import default_token_generator
from django.utils.http import urlsafe_base64_encode
from django.utils.encoding import force_bytes
from django.core import mail
from rest_framework import status
from rest_framework.test import APIClient
from apps.core.models import User, AuditLog
from apps.core.tokens import email_verification_token_generator


@pytest.fixture
def auth_client():
    return APIClient()


@pytest.fixture
def active_user(db):
    return User.objects.create_user(
        email="p21_user@example.com",
        password="ValidPassword123!",
        first_name="Test",
        last_name="Active",
        is_active=True
    )


@pytest.fixture
def inactive_user(db):
    return User.objects.create_user(
        email="p21_inactive@example.com",
        password="ValidPassword123!",
        first_name="Test",
        last_name="Inactive",
        is_active=False
    )


@pytest.mark.django_db
def test_password_reset_inactive_user_rejected(auth_client, inactive_user):
    """2.1: PasswordResetConfirmView must reject reset for inactive users."""
    uid = urlsafe_base64_encode(force_bytes(inactive_user.pk))
    token = default_token_generator.make_token(inactive_user)
    
    resp = auth_client.post("/api/v1/auth/password/reset/confirm/", {
        "uid": uid,
        "token": token,
        "new_password": "NewSecretPassword123!"
    })
    assert resp.status_code == status.HTTP_400_BAD_REQUEST
    assert "invalid or expired" in resp.data.get("error", "").lower()


@pytest.mark.django_db
def test_email_verification_token_isolation(auth_client, active_user):
    """2.1: Email verification token cannot reset password and reset token cannot verify email."""
    uid = urlsafe_base64_encode(force_bytes(active_user.pk))
    
    # Generate verification token using the custom generator
    verify_token = email_verification_token_generator.make_token(active_user)
    
    # Verification token cannot be used to confirm password reset
    reset_resp = auth_client.post("/api/v1/auth/password/reset/confirm/", {
        "uid": uid,
        "token": verify_token,
        "new_password": "NewSecretPassword123!"
    })
    assert reset_resp.status_code == status.HTTP_400_BAD_REQUEST

    # Reset token cannot be used to verify email
    reset_token = default_token_generator.make_token(active_user)
    verify_resp = auth_client.post("/api/v1/auth/verify-email/", {
        "uid": uid,
        "token": reset_token
    })
    assert verify_resp.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_register_duplicate_email_dispatches_notice_without_leaking(auth_client, active_user):
    """2.1: RegisterSerializer does not leak existence; sends 'already exists' notice."""
    mail.outbox.clear()
    resp = auth_client.post("/api/v1/auth/register/", {
        "email": active_user.email,
        "password": "AnotherPassword123!",
        "first_name": "Duplicate",
        "last_name": "User"
    })
    assert resp.status_code == status.HTTP_201_CREATED
    assert "Registration request received" in resp.data.get("message", "")
    # Check notice email dispatched
    assert any(active_user.email in m.to for m in mail.outbox)


@pytest.mark.django_db
def test_dpdp_profile_deletion_anonymizes_email_and_nulls_ip(auth_client, active_user):
    """2.1: ProfileView.delete replaces email with deleted-<uuid>@invalid and nulls AuditLog.ip_address."""
    AuditLog.objects.create(
        user=active_user,
        action='LOGIN',
        model_name='User',
        object_id=str(active_user.id),
        ip_address='192.168.1.100'
    )
    
    auth_client.force_authenticate(user=active_user)
    resp = auth_client.delete("/api/v1/auth/profile/", {"confirm_password": "ValidPassword123!"}, format="json")
    assert resp.status_code == status.HTTP_200_OK
    
    active_user.refresh_from_db()
    assert active_user.is_active is False
    assert active_user.email.startswith("deleted-") and active_user.email.endswith("@invalid")
    
    # Audit log IP addresses must be nulled
    logs = AuditLog.objects.filter(user=active_user)
    assert logs.exists()
    for log in logs:
        assert log.ip_address is None
