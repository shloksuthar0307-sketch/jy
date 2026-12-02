import pytest
from django.test import RequestFactory
from rest_framework.throttling import BaseThrottle
from apps.core.views import get_client_ip as core_get_client_ip
import apps.payments.admin_views as admin_views_module


def test_admin_views_uses_core_trusted_proxy_helper():
    """M2: admin_views must import and use apps.core.views.get_client_ip instead of vulnerable XFF splitting."""
    # Ensure admin_views uses the helper from apps.core.views
    assert admin_views_module.get_client_ip is core_get_client_ip


def test_client_ip_does_not_trust_unconfigured_spoofed_xff():
    """M2: get_client_ip must use BaseThrottle ident, ignoring spoofed client-supplied XFF when unproxied."""
    factory = RequestFactory()
    request = factory.get(
        "/api/v1/payments/admin/dashboard/",
        HTTP_X_FORWARDED_FOR="203.0.113.195, 70.41.3.18",
        REMOTE_ADDR="198.51.100.1"
    )
    # Using apps.payments.admin_views.get_client_ip
    ip = admin_views_module.get_client_ip(request)
    # DRF BaseThrottle returns REMOTE_ADDR when NUM_PROXIES is None or 0
    expected_ip = BaseThrottle().get_ident(request)
    assert ip == expected_ip
