from rest_framework.throttling import SimpleRateThrottle, ScopedRateThrottle
from django.http import JsonResponse
from django.core.cache import cache

def axes_lockout_response(request, credentials=None, *args, **kwargs):
    return JsonResponse(
        {'error': 'Account locked temporarily due to too many failed login attempts. Please try again later.'},
        status=429
    )

class LoginIPThrottle(SimpleRateThrottle):
    scope = 'login'

    def get_cache_key(self, request, view):
        return f"throttle_login_ip_{self.get_ident(request)}"

class LoginEmailThrottle(SimpleRateThrottle):
    scope = 'login'

    def get_cache_key(self, request, view):
        raw_email = request.data.get('email')
        if not isinstance(raw_email, str):
            return None
        email = raw_email.strip().lower()
        if not email:
            return None
        return f"throttle_login_email_{email}"

class BaseUserOrIPThrottle(SimpleRateThrottle):
    scope = None

    def get_cache_key(self, request, view):
        if request.user and request.user.is_authenticated:
            ident = request.user.pk
        else:
            ident = self.get_ident(request)
        return self.cache_format % {
            'scope': self.scope,
            'ident': ident
        }

class RegisterThrottle(BaseUserOrIPThrottle):
    scope = 'register'

class PasswordResetThrottle(SimpleRateThrottle):
    scope = 'password_reset'

    def get_cache_key(self, request, view):
        return f"throttle_pwd_reset_{self.get_ident(request)}"

class EmailVerifyThrottle(SimpleRateThrottle):
    scope = 'email_verify'

    def get_cache_key(self, request, view):
        return f"throttle_email_verify_{self.get_ident(request)}"

class ContactThrottle(BaseUserOrIPThrottle):
    scope = 'contact'

class QuoteSubmitThrottle(BaseUserOrIPThrottle):
    scope = 'quote_submit'

class CartThrottle(BaseUserOrIPThrottle):
    scope = 'cart'

class TokenRefreshThrottle(ScopedRateThrottle):
    scope = 'token_refresh'

LOCKOUT_THRESHOLD = 5
LOCKOUT_DURATION = 300  # 5 minutes

def get_lockout_key(email, ip=None):
    clean_email = (email or '').strip().lower()
    return f"failed_logins_{clean_email}"

def is_account_locked(email, ip=None):
    key = get_lockout_key(email)
    return cache.get(key, 0) >= LOCKOUT_THRESHOLD

def record_failed_attempt(email, ip=None):
    key = get_lockout_key(email)
    attempts = cache.get(key, 0) + 1
    cache.set(key, attempts, timeout=LOCKOUT_DURATION)
    return attempts

def clear_failed_attempts(email, ip=None):
    key = get_lockout_key(email)
    cache.delete(key)
