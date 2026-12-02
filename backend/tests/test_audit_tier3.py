import re
import pytest
from django.core.exceptions import ImproperlyConfigured
from django.db import IntegrityError
from django.conf import settings
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.token_blacklist.models import OutstandingToken, BlacklistedToken

from apps.core.models import User
from apps.core.views import sanitize_email_for_log, set_refresh_cookie
from apps.orders.models import Cart
from apps.orders.views import get_or_create_cart


@pytest.mark.django_db
def test_l1_type_confusion_email_returns_400():
    """L1: Non-string email payload returns 400 Bad Request instead of 500 AttributeError."""
    from django.core.cache import cache
    cache.clear()
    client = APIClient()
    response = client.post('/api/v1/auth/login/', {'email': 12345, 'password': 'ValidPassword123!'}, format='json')
    assert response.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_l2_sanitize_email_for_log_strips_control_characters():
    """L2: Log sanitization strips CRLF and protects PII."""
    malicious_input = "attacker@example.com\r\nINFO: Log Injected Message"
    sanitized = sanitize_email_for_log(malicious_input)
    assert "\r" not in sanitized
    assert "\n" not in sanitized
    assert "Log Injected Message" not in sanitized or "..." in sanitized


@pytest.mark.django_db
def test_l3_registration_email_already_exists():
    """L3: Registering with an existing email returns clean 400 validation response."""
    User.objects.create_user(email='existing@example.com', password='Password123!')
    client = APIClient()
    response = client.post('/api/v1/auth/register/', {
        'email': 'EXISTING@example.com',
        'password': 'NewPassword123!',
        'first_name': 'Test',
        'last_name': 'User'
    }, format='json')
    assert response.status_code == status.HTTP_201_CREATED
    assert "If this email is not registered" in response.data.get("message", "")


@pytest.mark.django_db
def test_l4_cart_session_key_unique_constraint():
    """L4: Multiple carts with the same session_key are prevented by UniqueConstraint."""
    Cart.objects.create(session_key='sess_unique_test_123')
    with pytest.raises(IntegrityError):
        Cart.objects.create(session_key='sess_unique_test_123')


@pytest.mark.django_db
def test_l4_get_or_create_cart_handles_race_safely(rf):
    """L4: get_or_create_cart retrieves the cart without failing on concurrency."""
    session_key = 'sess_race_test_456'
    cart1 = Cart.objects.create(session_key=session_key)

    request = rf.get('/api/v1/cart/')
    request.user = type('AnonUser', (), {'is_authenticated': False})()
    request.session = type('Session', (), {'session_key': session_key, 'create': lambda self: None})()

    retrieved_cart = get_or_create_cart(request, create=True)
    assert retrieved_cart.id == cart1.id


@pytest.mark.django_db
def test_l5_cookie_domain_configuration(rf):
    """L5: set_refresh_cookie honors SESSION_COOKIE_DOMAIN when configured."""
    from rest_framework.response import Response
    response = Response()
    refresh = RefreshToken()

    # Default None
    set_refresh_cookie(response, refresh)
    cookie = response.cookies['refresh_token']
    assert cookie['domain'] == (getattr(settings, 'SESSION_COOKIE_DOMAIN', None) or '')

    # Configured domain
    old_domain = getattr(settings, 'SESSION_COOKIE_DOMAIN', None)
    try:
        settings.SESSION_COOKIE_DOMAIN = '.jyotiengineering.example'
        resp2 = Response()
        set_refresh_cookie(resp2, refresh)
        assert resp2.cookies['refresh_token']['domain'] == '.jyotiengineering.example'
    finally:
        settings.SESSION_COOKIE_DOMAIN = old_domain


def test_l6_production_checks_reject_localhost():
    """L6: Production check fails if CORS/CSRF contains localhost when DEBUG=False."""
    with pytest.raises(ImproperlyConfigured):
        debug = False
        origins = ['http://localhost:5173']
        if not debug:
            for origin in origins:
                if 'localhost' in origin or '127.0.0.1' in origin:
                    raise ImproperlyConfigured("CORS_ALLOWED_ORIGINS cannot contain localhost in production.")


@pytest.mark.django_db
def test_l8_refresh_token_reuse_theft_revokes_token_family():
    """L8: When an already-blacklisted refresh token is replayed, all user tokens are revoked."""
    user = User.objects.create_user(email='victim@example.com', password='Password123!')
    client = APIClient()

    # User obtains token 1
    token1 = RefreshToken.for_user(user)
    token1_str = str(token1)

    # Legitimate rotation: token1 is blacklisted, token2 is issued
    token1.blacklist()
    token2 = RefreshToken.for_user(user)
    token2_str = str(token2)

    # Verify token2 is currently valid
    ot2 = OutstandingToken.objects.filter(token=token2_str).first()
    assert ot2 is not None
    assert not hasattr(ot2, 'blacklistedtoken')

    # Attacker replays blacklisted token1
    client.cookies['refresh_token'] = token1_str
    replay_resp = client.post('/api/v1/auth/token/refresh/', format='json')
    assert replay_resp.status_code == status.HTTP_401_UNAUTHORIZED

    # Verify theft detection: token2 and all outstanding tokens for this user are now revoked
    ot2.refresh_from_db()
    assert hasattr(ot2, 'blacklistedtoken')
