import json
import logging
import re
import uuid
import contextvars
from datetime import datetime, timezone
from typing import Optional
from django.conf import settings

_request_id_ctx: contextvars.ContextVar[Optional[str]] = contextvars.ContextVar('request_id', default=None)
_user_id_ctx: contextvars.ContextVar[Optional[str]] = contextvars.ContextVar('user_id', default=None)
_REQUEST_ID_RE = re.compile(r'^[A-Za-z0-9_-]{1,64}$')

def get_current_request_id():
    return _request_id_ctx.get()

def get_current_user_id():
    return _user_id_ctx.get()

def set_current_user_id(user_id):
    return _user_id_ctx.set(user_id)

class RequestIDMiddleware:
    """
    Reads incoming X-Request-ID or generates a UUID, attaches it to the request and response,
    and sets thread/context variables for log correlation.
    """
    def __init__(self, get_response):
        self.get_response = get_response

    def process_view(self, request, view_func, view_args, view_kwargs):
        user = getattr(request, 'user', None)
        if user and user.is_authenticated:
            _user_id_ctx.set(str(user.id))
        return None

    def __call__(self, request):
        raw_req_id = request.headers.get('X-Request-ID') or request.META.get('HTTP_X_REQUEST_ID')
        if raw_req_id and _REQUEST_ID_RE.fullmatch(str(raw_req_id)):
            req_id = str(raw_req_id)
        else:
            req_id = uuid.uuid4().hex

        request.request_id = req_id
        token = _request_id_ctx.set(req_id)
        user_token = _user_id_ctx.set(None)

        try:
            response = self.get_response(request)
        finally:
            _request_id_ctx.reset(token)
            _user_id_ctx.reset(user_token)

        response['X-Request-ID'] = req_id
        return response


class AuthenticatedCacheControlMiddleware:
    """
    Prevents caching of sensitive authenticated endpoints by adding:
    Cache-Control: no-store, no-cache, must-revalidate, private
    Pragma: no-cache
    to all authenticated /api/v1/ responses.
    """
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)

        # Check authentication on Django request or DRF context
        user = getattr(request, 'user', None)
        if not (user and user.is_authenticated):
            renderer_req = getattr(response, 'renderer_context', {}).get('request')
            if renderer_req:
                user = getattr(renderer_req, 'user', None)

        if user and user.is_authenticated:
            if not _user_id_ctx.get():
                _user_id_ctx.set(str(user.id))
            if request.path.startswith('/api/v1/'):
                response['Cache-Control'] = 'no-store, no-cache, must-revalidate, private'
                response['Pragma'] = 'no-cache'

        return response


class SecurityHeadersMiddleware:
    """
    Defensive security middleware adding standard enterprise headers:
    - Content-Security-Policy: Real HTTP header
    - Strict-Transport-Security (HSTS): Enforce HTTPS
    - X-Frame-Options: Clickjacking defense
    - Permissions-Policy: Disables unneeded browser sensors & restricts payment API
    - Cross-Origin-Opener-Policy (COOP): Mitigates cross-origin side-channel attacks (Spectre)
    - Cross-Origin-Resource-Policy (CORP): Prevents cross-origin resource leaks
    - X-Content-Type-Options: Guarantees MIME-sniffing prevention
    """
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        response['X-Frame-Options'] = 'DENY'
        response['Permissions-Policy'] = 'camera=(), microphone=(), geolocation=(), payment=(self)'
        response['Cross-Origin-Opener-Policy'] = 'same-origin'
        response['Cross-Origin-Resource-Policy'] = 'same-site'
        if 'X-Content-Type-Options' not in response:
            response['X-Content-Type-Options'] = 'nosniff'

        if 'Content-Security-Policy' not in response:
            response['Content-Security-Policy'] = (
                "default-src 'self'; script-src 'self'; frame-src 'none'; frame-ancestors 'none'; "
                "connect-src 'self'; img-src 'self' data:; "
                "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
                "font-src 'self' https://fonts.gstatic.com data:; base-uri 'self';"
            )

        if not getattr(settings, 'DEBUG', True) or request.is_secure():
            response['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains; preload'

        return response


class StructuredJSONFormatter(logging.Formatter):
    """
    Outputs log records as single-line JSON with timestamp, level, logger,
    message, request_id, user_id, and exception traces.
    """
    def format(self, record):
        log_data = {
            'timestamp': datetime.now(timezone.utc).isoformat(),
            'level': record.levelname,
            'logger': record.name,
            'message': record.getMessage(),
        }

        request_id = getattr(record, 'request_id', None) or get_current_request_id()
        if request_id:
            log_data['request_id'] = str(request_id)

        user_id = getattr(record, 'user_id', None) or get_current_user_id()
        if user_id:
            log_data['user_id'] = str(user_id)

        if record.exc_info:
            log_data['exception'] = self.formatException(record.exc_info)

        return json.dumps(log_data)
