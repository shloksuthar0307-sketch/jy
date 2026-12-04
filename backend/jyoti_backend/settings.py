import os
import secrets
from pathlib import Path
from datetime import timedelta
from decimal import Decimal
import dj_database_url
from dotenv import load_dotenv
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(os.path.join(BASE_DIR, '.env'))

# DEBUG must default to False
DEBUG = os.getenv('DEBUG', 'False').lower() in ('true', '1', 't')

SECRET_KEY = os.getenv('SECRET_KEY')
if not SECRET_KEY:
    if not DEBUG:
        raise ImproperlyConfigured('SECRET_KEY environment variable is required when DEBUG=False.')
    SECRET_KEY = secrets.token_urlsafe(50)

ALLOWED_HOSTS = [h.strip() for h in os.getenv('ALLOWED_HOSTS', 'localhost,127.0.0.1').split(',') if h.strip()]

ADMIN_URL = os.getenv('ADMIN_URL', 'admin/').strip('/') + '/'

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    
    # Third party
    'rest_framework',
    'rest_framework_simplejwt',
    'rest_framework_simplejwt.token_blacklist',
    'corsheaders',
    'django_filters',
    'axes',
    'django_otp',
    'django_otp.plugins.otp_totp',
    'django_otp.plugins.otp_static',
    
    # Local apps
    'apps.core.apps.CoreConfig',
    'apps.products.apps.ProductsConfig',
    'apps.quotations.apps.QuotationsConfig',
    'apps.orders.apps.OrdersConfig',
    'apps.payments.apps.PaymentsConfig',
    'apps.communications.apps.CommunicationsConfig',
]

MIDDLEWARE = [
    'jyoti_backend.middleware.RequestIDMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'csp.middleware.CSPMiddleware',
    'jyoti_backend.middleware.SecurityHeadersMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django_otp.middleware.OTPMiddleware',
    'axes.middleware.AxesMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
    'jyoti_backend.middleware.AuthenticatedCacheControlMiddleware',
]

AUTHENTICATION_BACKENDS = [
    'axes.backends.AxesStandaloneBackend',
    'django.contrib.auth.backends.ModelBackend',
]

ROOT_URLCONF = 'jyoti_backend.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [BASE_DIR / 'templates'],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'jyoti_backend.wsgi.application'

# Database Configuration: PostgreSQL (Prod) with SQLite Fallback
DATABASE_URL = os.getenv('DATABASE_URL', '')
if DATABASE_URL:
    DATABASES = {
        'default': dj_database_url.parse(DATABASE_URL)
    }
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'db.sqlite3',
        }
    }

SILENCED_SYSTEM_CHECKS = ['axes.W006']

AUTH_USER_MODEL = 'core.User'

PASSWORD_HASHERS = [
    'django.contrib.auth.hashers.Argon2PasswordHasher',
    'django.contrib.auth.hashers.PBKDF2PasswordHasher',
    'django.contrib.auth.hashers.PBKDF2SHA1PasswordHasher',
    'django.contrib.auth.hashers.BCryptSHA256PasswordHasher',
]

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator', 'OPTIONS': {'min_length': 10}},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'Asia/Kolkata'
USE_I18N = True
USE_TZ = True

STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
STATICFILES_DIRS = [BASE_DIR / 'static']

MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

REST_FRAMEWORK = {
    'NUM_PROXIES': int(os.getenv('NUM_PROXIES', '1')),
    'EXCEPTION_HANDLER': 'jyoti_backend.exceptions.custom_exception_handler',
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'apps.core.authentication.ContextJWTAuthentication',
        'rest_framework.authentication.SessionAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticated',
    ),
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        'anon': '60/min',
        'user': '300/min',
        'login': '5/min',
        'register': '5/hour',
        'contact': '5/hour',
        'quote_submit': '10/hour',
        'cart': '120/min',
        'password_reset': '15/min',
        'email_verify': '15/min',
        'token_refresh': '30/min',
    },
    'DEFAULT_FILTER_BACKENDS': (
        'django_filters.rest_framework.DjangoFilterBackend',
        'rest_framework.filters.SearchFilter',
        'rest_framework.filters.OrderingFilter',
    ),
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 12,
}

JWT_SIGNING_KEY = os.getenv('JWT_SIGNING_KEY', '').strip()
if not JWT_SIGNING_KEY:
    if DEBUG:
        JWT_SIGNING_KEY = 'dev-distinct-jwt-signing-key-not-secret-key-32chars'
    else:
        JWT_SIGNING_KEY = ''

if JWT_SIGNING_KEY and JWT_SIGNING_KEY == SECRET_KEY:
    raise ImproperlyConfigured("JWT_SIGNING_KEY must be distinct from SECRET_KEY.")

SIMPLE_JWT = {
    'SIGNING_KEY': JWT_SIGNING_KEY,
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=15),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'UPDATE_LAST_LOGIN': True,
    'AUTH_HEADER_TYPES': ('Bearer',),
}

CORS_ALLOWED_ORIGINS = [
    origin.strip() for origin in os.getenv(
        'CORS_ALLOWED_ORIGINS',
        'http://localhost:5173,http://127.0.0.1:5173' if DEBUG else ''
    ).split(',') if origin.strip()
]
CORS_ALLOW_CREDENTIALS = True

CSRF_TRUSTED_ORIGINS = [
    origin.strip() for origin in os.getenv(
        'CSRF_TRUSTED_ORIGINS',
        'http://localhost:5173,http://127.0.0.1:5173' if DEBUG else ''
    ).split(',') if origin.strip()
]
SESSION_COOKIE_SAMESITE = 'Lax'
CSRF_COOKIE_SAMESITE = 'Lax'
SESSION_COOKIE_DOMAIN = os.getenv('SESSION_COOKIE_DOMAIN', None)
CSRF_COOKIE_DOMAIN = os.getenv('CSRF_COOKIE_DOMAIN', None)

FILE_UPLOAD_MAX_MEMORY_SIZE = 2 * 1024 * 1024   # 2 MB
DATA_UPLOAD_MAX_MEMORY_SIZE = 2 * 1024 * 1024   # 2 MB

# Content Security Policy (django-csp 4.x)
CONTENT_SECURITY_POLICY = {
    'DIRECTIVES': {
        'default-src': ["'self'"],
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        'font-src': ["'self'", "https://fonts.gstatic.com", "data:"],
        'img-src': ["'self'", "data:"],
        'connect-src': ["'self'"],
        'frame-src': ["'none'"],
        'frame-ancestors': ["'none'"],
        'base-uri': ["'self'"],
    }
}

# Cache Configuration (Redis in production, LocMemCache in test/dev)
def validate_redis_config(debug: bool, redis_url: str):
    if not debug and not (redis_url and redis_url.strip()):
        raise ImproperlyConfigured(
            "REDIS_URL must be configured when DEBUG=False for production caching and rate limiting."
        )

REDIS_URL = os.getenv('REDIS_URL', '').strip()
validate_redis_config(DEBUG, REDIS_URL)

if REDIS_URL:
    CACHES = {
        'default': {
            'BACKEND': 'django.core.cache.backends.redis.RedisCache',
            'LOCATION': REDIS_URL,
        }
    }
else:
    CACHES = {
        'default': {
            'BACKEND': 'django.core.cache.backends.locmem.LocMemCache',
        }
    }

# django-axes Configuration
AXES_FAILURE_LIMIT = 5
AXES_COOLOFF_TIME = timedelta(minutes=5)
AXES_RESET_ON_SUCCESS = True
AXES_LOCKOUT_CALLABLE = 'apps.core.throttling.axes_lockout_response'
AXES_CLIENT_IP_CALLABLE = 'apps.core.views.get_client_ip'
AXES_LOCKOUT_PARAMETERS = [['username', 'ip_address']]

# Feature Flags
REQUIRE_EMAIL_VERIFICATION = os.getenv(
    'REQUIRE_EMAIL_VERIFICATION',
    'True' if not DEBUG else 'False'
).lower() in ('true', '1')

REQUIRE_ADMIN_REAUTH = os.getenv(
    'REQUIRE_ADMIN_REAUTH',
    'True' if not DEBUG else 'False'
).lower() in ('true', '1', 'yes')

# Email Configuration
EMAIL_BACKEND = os.getenv('EMAIL_BACKEND', 'django.core.mail.backends.console.EmailBackend' if DEBUG else 'django.core.mail.backends.smtp.EmailBackend')
EMAIL_HOST = os.getenv('EMAIL_HOST', 'localhost')
EMAIL_PORT = int(os.getenv('EMAIL_PORT', '587'))
EMAIL_USE_TLS = os.getenv('EMAIL_USE_TLS', 'True').lower() == 'true'
EMAIL_HOST_USER = os.getenv('EMAIL_HOST_USER', '')
EMAIL_HOST_PASSWORD = os.getenv('EMAIL_HOST_PASSWORD', '')
DEFAULT_FROM_EMAIL = os.getenv('DEFAULT_FROM_EMAIL', 'Jyoti Engineering <no-reply@jyotiengineering.example>')
FRONTEND_URL = os.getenv('FRONTEND_URL', 'http://localhost:5173' if DEBUG else '').strip()

LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'formatters': {
        'verbose': {
            'format': '[{asctime}] {levelname} {name}: {message}',
            'style': '{',
        },
        'json': {
            '()': 'jyoti_backend.middleware.StructuredJSONFormatter',
        },
    },
    'handlers': {
        'console': {
            'class': 'logging.StreamHandler',
            'formatter': 'json' if (not DEBUG or os.getenv('USE_JSON_LOGGING', 'False').lower() in ('true', '1')) else 'verbose',
        },
    },
    'loggers': {
        'django': {
            'handlers': ['console'],
            'level': os.getenv('DJANGO_LOG_LEVEL', 'INFO'),
        },
        'security': {
            'handlers': ['console'],
            'level': 'INFO',
            'propagate': False,
        },
    },
}

# Business & Payment Configuration
TAX_RATE = Decimal('0.18')
FREE_SHIPPING_THRESHOLD = Decimal('15000.00')
STANDARD_SHIPPING_FEE = Decimal('750.00')

# Cloud Storage Configuration (Optional S3 / GCS for ephemeral deployments)
USE_S3 = os.getenv('USE_S3', 'False').lower() in ('true', '1')
if USE_S3:
    AWS_ACCESS_KEY_ID = os.getenv('AWS_ACCESS_KEY_ID')
    AWS_SECRET_ACCESS_KEY = os.getenv('AWS_SECRET_ACCESS_KEY')
    AWS_STORAGE_BUCKET_NAME = os.getenv('AWS_STORAGE_BUCKET_NAME')
    AWS_S3_REGION_NAME = os.getenv('AWS_S3_REGION_NAME', 'ap-south-1')
    AWS_DEFAULT_ACL = None
    AWS_S3_FILE_OVERWRITE = False
    STORAGES = {
        "default": {
            "BACKEND": "storages.backends.s3boto3.S3Boto3Storage",
        },
        "staticfiles": {
            "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage",
        },
    }

SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = 'DENY'
SECURE_REFERRER_POLICY = 'same-origin'

def validate_youpi_config(debug: bool, merchant_key, webhook_secret, base_url, checkout_url):
    if not debug:
        for key_name, key_val in [('YOUPI_MERCHANT_KEY', merchant_key), ('YOUPI_WEBHOOK_SECRET', webhook_secret)]:
            if not key_val:
                raise ImproperlyConfigured(f"{key_name} must be configured when DEBUG=False.")
            if 'CLIENT INPUT REQUIRED' in key_val or 'CLIENT_INPUT_REQUIRED' in key_val:
                raise ImproperlyConfigured(f"{key_name} contains placeholder value when DEBUG=False.")
            if len(key_val) < 32:
                raise ImproperlyConfigured(f"{key_name} must be at least 32 characters long when DEBUG=False.")

        if not base_url or not base_url.startswith('https://'):
            raise ImproperlyConfigured(f"YOUPI_BASE_URL must use https:// when DEBUG=False: {base_url}")
        if not checkout_url or not checkout_url.startswith('https://'):
            raise ImproperlyConfigured(f"YOUPI_CHECKOUT_URL must use https:// when DEBUG=False: {checkout_url}")

def validate_production_security(debug: bool, database_url: str, email_backend: str, redis_url: str, allowed_hosts: list, jwt_signing_key: str, frontend_url: str = ''):
    if not debug:
        if not database_url or 'sqlite' in database_url.lower():
            raise ImproperlyConfigured("DATABASE_URL must be configured with a production database (e.g. PostgreSQL) when DEBUG=False.")
        if not email_backend or 'console' in email_backend.lower():
            raise ImproperlyConfigured("EMAIL_BACKEND must not use console backend when DEBUG=False.")
        if not redis_url or not redis_url.strip():
            raise ImproperlyConfigured("REDIS_URL must be configured when DEBUG=False.")
        if not allowed_hosts or any(h in ('localhost', '127.0.0.1', '*') for h in allowed_hosts):
            raise ImproperlyConfigured("ALLOWED_HOSTS must not contain localhost, 127.0.0.1, or '*' when DEBUG=False.")
        if not jwt_signing_key or not jwt_signing_key.strip():
            raise ImproperlyConfigured("JWT_SIGNING_KEY must be configured when DEBUG=False.")
        if jwt_signing_key == SECRET_KEY:
            raise ImproperlyConfigured("JWT_SIGNING_KEY must be distinct from SECRET_KEY when DEBUG=False.")
        if not frontend_url or not frontend_url.strip():
            raise ImproperlyConfigured("FRONTEND_URL must be configured when DEBUG=False.")
        lower_frontend = frontend_url.strip().lower()
        if not lower_frontend.startswith('https://'):
            raise ImproperlyConfigured("FRONTEND_URL must start with https:// when DEBUG=False.")
        if 'localhost' in lower_frontend or '127.0.0.1' in lower_frontend:
            raise ImproperlyConfigured("FRONTEND_URL must not contain localhost or 127.0.0.1 when DEBUG=False.")


if not DEBUG:
    validate_production_security(
        DEBUG,
        DATABASE_URL,
        EMAIL_BACKEND,
        REDIS_URL,
        ALLOWED_HOSTS,
        JWT_SIGNING_KEY,
        FRONTEND_URL
    )
    if not CORS_ALLOWED_ORIGINS:
        raise ImproperlyConfigured("CORS_ALLOWED_ORIGINS must be configured when DEBUG=False.")
    for origin in CORS_ALLOWED_ORIGINS:
        if 'localhost' in origin or '127.0.0.1' in origin:
            raise ImproperlyConfigured(f"CORS_ALLOWED_ORIGINS must not contain localhost or 127.0.0.1 in production: {origin}")

    if not CSRF_TRUSTED_ORIGINS:
        raise ImproperlyConfigured("CSRF_TRUSTED_ORIGINS must be configured when DEBUG=False.")
    for origin in CSRF_TRUSTED_ORIGINS:
        if 'localhost' in origin or '127.0.0.1' in origin:
            raise ImproperlyConfigured(f"CSRF_TRUSTED_ORIGINS must not contain localhost or 127.0.0.1 in production: {origin}")

    SECURE_SSL_REDIRECT = os.getenv('SECURE_SSL_REDIRECT', 'True').lower() == 'true'
    SECURE_REDIRECT_EXEMPT = [r'^api/v1/health/$']
    SECURE_HSTS_SECONDS = 31536000
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = True
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    X_FRAME_OPTIONS = 'DENY'
    SECURE_REFERRER_POLICY = 'same-origin'
    if os.getenv('SECURE_PROXY_SSL_HEADER', '').lower() in ('true', '1') or (not DEBUG and os.getenv('BEHIND_REVERSE_PROXY', 'True').lower() == 'true'):
        SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')

# YouPI Sovereign UPI Gateway Settings
YOUPI_BASE_URL = os.getenv('YOUPI_BASE_URL', 'http://localhost:6100').rstrip('/')
YOUPI_CHECKOUT_URL = os.getenv('YOUPI_CHECKOUT_URL', 'http://localhost:7000').rstrip('/')
YOUPI_MERCHANT_ID = os.getenv('YOUPI_MERCHANT_ID', '00000000-0000-0000-0000-000000000001')
YOUPI_RETURN_URL = os.getenv('YOUPI_RETURN_URL', 'http://localhost:5173/payment-callback')
YOUPI_TIMEOUT_SECONDS = int(os.getenv('YOUPI_TIMEOUT_SECONDS', '10'))

raw_merchant_key = os.getenv('YOUPI_MERCHANT_KEY')
raw_webhook_secret = os.getenv('YOUPI_WEBHOOK_SECRET')

validate_youpi_config(DEBUG, raw_merchant_key, raw_webhook_secret, YOUPI_BASE_URL, YOUPI_CHECKOUT_URL)

if not DEBUG:
    YOUPI_MERCHANT_KEY = raw_merchant_key
    YOUPI_WEBHOOK_SECRET = raw_webhook_secret
else:
    YOUPI_MERCHANT_KEY = raw_merchant_key if raw_merchant_key else "dev-only-not-a-secret"
    YOUPI_WEBHOOK_SECRET = raw_webhook_secret if raw_webhook_secret else "dev-only-not-a-secret"

CLIENT_GSTIN = os.getenv('CLIENT_GSTIN', '')
CLIENT_SUPPORT_EMAIL = os.getenv('CLIENT_SUPPORT_EMAIL', 'support@jyotiengineering.example')
CLIENT_SUPPORT_PHONE = os.getenv('CLIENT_SUPPORT_PHONE', '')
CLIENT_ADDRESS = os.getenv('CLIENT_ADDRESS', 'Ahmedabad, Gujarat, India')

# Antivirus scan toggle for quote attachments (defaults to True in production)
CLAMAV_HOST = os.getenv('CLAMAV_HOST', 'clamav')
CLAMAV_PORT = int(os.getenv('CLAMAV_PORT', '3310'))
CLAMAV_TIMEOUT = int(os.getenv('CLAMAV_TIMEOUT', '10'))
QUOTE_AV_SCAN = os.getenv('QUOTE_AV_SCAN', str(not DEBUG)).lower() in ('true', '1', 'yes')
AV_SCANNER_FUNCTION = 'apps.quotations.views.clamav_scan_file' if QUOTE_AV_SCAN else None
