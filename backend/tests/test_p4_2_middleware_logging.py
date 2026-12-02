import json
import logging
from unittest.mock import MagicMock
import pytest
from rest_framework.test import APIClient
from apps.core.models import User
from jyoti_backend.middleware import StructuredJSONFormatter, _request_id_ctx

@pytest.mark.django_db
def test_x_request_id_generated_when_missing():
    client = APIClient()
    resp = client.get('/api/v1/products/')
    assert resp.status_code == 200
    assert 'X-Request-ID' in resp
    assert len(resp['X-Request-ID']) >= 16

@pytest.mark.django_db
def test_x_request_id_echoed_when_provided():
    client = APIClient()
    custom_id = "test-req-id-abcdef-123456"
    resp = client.get('/api/v1/products/', HTTP_X_REQUEST_ID=custom_id)
    assert resp.status_code == 200
    assert resp['X-Request-ID'] == custom_id

@pytest.mark.django_db
def test_authenticated_api_response_has_no_store_cache_control():
    user = User.objects.create_user(email="cache.user@example.com", password="Password123!")
    client = APIClient()
    client.force_authenticate(user=user)

    resp = client.get('/api/v1/auth/profile/')
    assert resp.status_code == 200
    assert 'Cache-Control' in resp
    cache_control = resp['Cache-Control'].lower()
    assert 'no-store' in cache_control
    assert 'no-cache' in cache_control
    assert 'private' in cache_control
    assert resp.get('Pragma') == 'no-cache'

def test_structured_json_formatter():
    formatter = StructuredJSONFormatter()
    record = logging.LogRecord(
        name="test_logger",
        level=logging.INFO,
        pathname="test.py",
        lineno=10,
        msg="Transaction completed successfully",
        args=(),
        exc_info=None
    )
    token = _request_id_ctx.set("req-uuid-999")
    try:
        formatted = formatter.format(record)
        data = json.loads(formatted)
        assert data['level'] == 'INFO'
        assert data['logger'] == 'test_logger'
        assert data['message'] == 'Transaction completed successfully'
        assert data['request_id'] == 'req-uuid-999'
        assert 'timestamp' in data
    finally:
        _request_id_ctx.reset(token)
