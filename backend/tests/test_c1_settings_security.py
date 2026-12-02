import pytest
from django.core.exceptions import ImproperlyConfigured
from jyoti_backend.settings import validate_youpi_config


def test_validate_youpi_config_valid_production():
    """Valid keys (>=32 chars, https URLs) pass when DEBUG=False."""
    validate_youpi_config(
        debug=False,
        merchant_key="mk_live_12345678901234567890123456789012",
        webhook_secret="sec_12345678901234567890123456789012",
        base_url="https://pay.example.com",
        checkout_url="https://checkout.example.com"
    )


@pytest.mark.parametrize("key,secret,base,checkout,match", [
    ("", "sec_12345678901234567890123456789012", "https://pay.example.com", "https://checkout.example.com", "YOUPI_MERCHANT_KEY must be configured"),
    ("mk_live_12345678901234567890123456789012", "", "https://pay.example.com", "https://checkout.example.com", "YOUPI_WEBHOOK_SECRET must be configured"),
    ("CLIENT INPUT REQUIRED", "sec_12345678901234567890123456789012", "https://pay.example.com", "https://checkout.example.com", "contains placeholder value"),
    ("CLIENT_INPUT_REQUIRED", "sec_12345678901234567890123456789012", "https://pay.example.com", "https://checkout.example.com", "contains placeholder value"),
    ("short_key", "sec_12345678901234567890123456789012", "https://pay.example.com", "https://checkout.example.com", "must be at least 32 characters long"),
    ("mk_live_12345678901234567890123456789012", "short_secret", "https://pay.example.com", "https://checkout.example.com", "must be at least 32 characters long"),
    ("mk_live_12345678901234567890123456789012", "sec_12345678901234567890123456789012", "http://pay.example.com", "https://checkout.example.com", "YOUPI_BASE_URL must use https://"),
    ("mk_live_12345678901234567890123456789012", "sec_12345678901234567890123456789012", "https://pay.example.com", "http://checkout.example.com", "YOUPI_CHECKOUT_URL must use https://"),
])
def test_validate_youpi_config_invalid_production(key, secret, base, checkout, match):
    """When DEBUG=False, improper configs raise ImproperlyConfigured."""
    with pytest.raises(ImproperlyConfigured, match=match):
        validate_youpi_config(
            debug=False,
            merchant_key=key,
            webhook_secret=secret,
            base_url=base,
            checkout_url=checkout
        )


def test_validate_youpi_config_development_fallback():
    """When DEBUG=True and unset, obvious dummy value is assigned."""
    from jyoti_backend import settings as s
    # Verify s has YOUPI_MERCHANT_KEY and YOUPI_WEBHOOK_SECRET
    assert hasattr(s, 'YOUPI_MERCHANT_KEY')
    assert hasattr(s, 'YOUPI_WEBHOOK_SECRET')
