import os
from datetime import timedelta
from unittest.mock import patch
import pytest
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from apps.core.models import User
from rest_framework_simplejwt.tokens import RefreshToken
from jyoti_backend.settings import validate_production_security

def test_argon2_is_primary_hasher():
    assert hasattr(settings, 'PASSWORD_HASHERS')
    assert settings.PASSWORD_HASHERS[0] == 'django.contrib.auth.hashers.Argon2PasswordHasher'

    user = User(email="hasher_test@example.com")
    user.set_password("SecurePassword123!")
    assert user.password.startswith('argon2')

def test_token_lifetimes_config():
    assert settings.SIMPLE_JWT['ACCESS_TOKEN_LIFETIME'] == timedelta(minutes=15)
    assert settings.SIMPLE_JWT['REFRESH_TOKEN_LIFETIME'] == timedelta(days=7)

@pytest.mark.django_db
def test_admin_refresh_token_lifetime_is_8_hours():
    admin_user = User.objects.create_user(
        email="admin_token@example.com",
        password="ValidPassword123!",
        role="ADMIN"
    )
    from apps.core.views import generate_tokens_for_user
    tokens = generate_tokens_for_user(admin_user)
    refresh = RefreshToken(tokens['refresh'])
    # 8 hours = 28800 seconds
    assert refresh['exp'] - refresh['iat'] == 28800

@pytest.mark.django_db
def test_customer_refresh_token_lifetime_is_7_days():
    cust_user = User.objects.create_user(
        email="cust_token@example.com",
        password="ValidPassword123!",
        role="CUSTOMER"
    )
    from apps.core.views import generate_tokens_for_user
    tokens = generate_tokens_for_user(cust_user)
    refresh = RefreshToken(tokens['refresh'])
    # 7 days = 604800 seconds
    assert refresh['exp'] - refresh['iat'] == 604800

def test_debug_false_validation_checks_fire():
    # 1. Invalid or sqlite database
    with pytest.raises(ImproperlyConfigured, match="DATABASE_URL"):
        validate_production_security(
            debug=False,
            database_url="sqlite:///db.sqlite3",
            email_backend="django.core.mail.backends.smtp.EmailBackend",
            redis_url="redis://localhost:6379/0",
            allowed_hosts=["jyotiengineering.com"],
            jwt_signing_key="a"*32
        )

    # 2. Console email backend
    with pytest.raises(ImproperlyConfigured, match="EMAIL_BACKEND"):
        validate_production_security(
            debug=False,
            database_url="postgres://user:pass@db:5432/jyotidb",
            email_backend="django.core.mail.backends.console.EmailBackend",
            redis_url="redis://localhost:6379/0",
            allowed_hosts=["jyotiengineering.com"],
            jwt_signing_key="a"*32
        )

    # 3. Missing or empty Redis URL
    with pytest.raises(ImproperlyConfigured, match="REDIS_URL"):
        validate_production_security(
            debug=False,
            database_url="postgres://user:pass@db:5432/jyotidb",
            email_backend="django.core.mail.backends.smtp.EmailBackend",
            redis_url="",
            allowed_hosts=["jyotiengineering.com"],
            jwt_signing_key="a"*32
        )

    # 4. Insecure ALLOWED_HOSTS
    for bad_host in ["localhost", "127.0.0.1", "*"]:
        with pytest.raises(ImproperlyConfigured, match="ALLOWED_HOSTS"):
            validate_production_security(
                debug=False,
                database_url="postgres://user:pass@db:5432/jyotidb",
                email_backend="django.core.mail.backends.smtp.EmailBackend",
                redis_url="redis://localhost:6379/0",
                allowed_hosts=["jyotiengineering.com", bad_host],
                jwt_signing_key="a"*32
            )

    # 5. Missing JWT_SIGNING_KEY
    with pytest.raises(ImproperlyConfigured, match="JWT_SIGNING_KEY"):
        validate_production_security(
            debug=False,
            database_url="postgres://user:pass@db:5432/jyotidb",
            email_backend="django.core.mail.backends.smtp.EmailBackend",
            redis_url="redis://localhost:6379/0",
            allowed_hosts=["jyotiengineering.com"],
            jwt_signing_key=""
        )

    # 6. Missing, non-HTTPS, or localhost FRONTEND_URL
    for bad_frontend in ["", "http://jyotiengineering.com", "https://localhost:5173", "https://127.0.0.1"]:
        with pytest.raises(ImproperlyConfigured, match="FRONTEND_URL"):
            validate_production_security(
                debug=False,
                database_url="postgres://user:pass@db:5432/jyotidb",
                email_backend="django.core.mail.backends.smtp.EmailBackend",
                redis_url="redis://localhost:6379/0",
                allowed_hosts=["jyotiengineering.com"],
                jwt_signing_key="a"*32,
                frontend_url=bad_frontend,
            )

    # Valid configuration passes
    validate_production_security(
        debug=False,
        database_url="postgres://user:pass@db:5432/jyotidb",
        email_backend="django.core.mail.backends.smtp.EmailBackend",
        redis_url="redis://redis:6379/0",
        allowed_hosts=["jyotiengineering.com"],
        jwt_signing_key="a"*32,
        frontend_url="https://jyotiengineering.com",
    )


@pytest.mark.django_db
def test_healthcheck_returns_503_when_db_unhealthy():
    from rest_framework.test import APIClient
    client = APIClient()
    with patch('apps.communications.views.connection.cursor', side_effect=Exception("DB down")):
        res = client.get('/api/v1/health/')
    assert res.status_code == 503
    assert res.data['status'] == 'degraded'


@pytest.mark.django_db
def test_healthcheck_returns_503_when_redis_configured_and_unhealthy(settings):
    from rest_framework.test import APIClient
    settings.REDIS_URL = "redis://redis:6379/0"
    client = APIClient()
    with patch('apps.communications.views.cache.set', side_effect=Exception("Redis down")):
        res = client.get('/api/v1/health/')
    assert res.status_code == 503
    assert res.data['status'] == 'degraded'
