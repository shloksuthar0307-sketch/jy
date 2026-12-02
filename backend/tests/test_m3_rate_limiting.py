import pytest
from django.core.exceptions import ImproperlyConfigured
from django.core.cache import cache
from rest_framework.test import APIClient
from apps.core.models import User
from apps.core.throttling import is_account_locked, record_failed_attempt, clear_failed_attempts
from apps.core.views import CustomTokenRefreshView


def test_production_requires_redis_url(monkeypatch):
    """M3: When DEBUG=False, an unset or empty REDIS_URL must raise ImproperlyConfigured."""
    # We can test by re-evaluating the settings check logic or importing
    monkeypatch.delenv("REDIS_URL", raising=False)
    
    # Test function or validation in settings
    from jyoti_backend.settings import validate_redis_config
    with pytest.raises(ImproperlyConfigured, match="REDIS_URL"):
        validate_redis_config(debug=False, redis_url="")

    # Should not raise when debug=True
    validate_redis_config(debug=True, redis_url="")
    # Should not raise when debug=False and redis_url provided
    validate_redis_config(debug=False, redis_url="redis://127.0.0.1:6379/1")


@pytest.mark.django_db
def test_login_lockout_keyed_on_email_alone():
    """M3: Failed login attempts from one IP must lock out the email across different IPs."""
    email = "victim_m3@example.com"
    clear_failed_attempts(email)
    cache.clear()

    # Fail from IP 1.1.1.1 5 times
    for _ in range(5):
        record_failed_attempt(email, ip="1.1.1.1")

    # Check lockout from completely different IP 2.2.2.2
    assert is_account_locked(email, ip="2.2.2.2") is True

    client = APIClient()
    # Attempt login with that email from IP 2.2.2.2
    res = client.post(
        "/api/v1/auth/login/",
        {"email": email, "password": "WrongPassword!"},
        REMOTE_ADDR="2.2.2.2"
    )
    assert res.status_code == 429
    assert "temporarily locked" in res.data.get("error", "").lower()

    clear_failed_attempts(email)


def test_token_refresh_has_scoped_throttle():
    """M3: /auth/token/refresh/ must have a scoped throttle for token_refresh."""
    view = CustomTokenRefreshView()
    throttle_classes = view.get_throttles()
    throttle_scopes = [getattr(t, 'scope', getattr(t, 'throttle_scope', None)) for t in throttle_classes]
    assert 'token_refresh' in throttle_scopes or getattr(view, 'throttle_scope', '') == 'token_refresh'
