import logging
from unittest.mock import patch, MagicMock
import pytest
from apps.payments.sanitizer import sanitize_log_text
from apps.payments.youpi_adapter import YouPIClient, YouPIAdapterError

def test_sanitize_log_text_masks_pii():
    raw_error = "Error for customer john.doe@example.com with vpa merchant123@okaxis and utr: 123456789012"
    sanitized = sanitize_log_text(raw_error)

    # Neither email nor VPA nor UTR should appear in cleartext
    assert "john.doe@example.com" not in sanitized
    assert "j***@example.com" in sanitized

    assert "merchant123@okaxis" not in sanitized
    assert "m***@okaxis" in sanitized

    assert "123456789012" not in sanitized
    assert "****9012" in sanitized

def test_sanitize_log_text_truncates_long_payload():
    long_payload = "A" * 1000
    sanitized = sanitize_log_text(long_payload, max_length=100)
    assert len(sanitized) <= 125
    assert "[truncated]" in sanitized

def test_youpi_adapter_logs_sanitized_error(caplog):
    caplog.set_level(logging.ERROR)
    client = YouPIClient()

    mock_resp = MagicMock()
    mock_resp.status_code = 400
    mock_resp.text = '{"error": "Customer user.name@testdomain.com failed with vpa buyer99@upi and utr: 987654321012"}'

    with patch('requests.post', return_value=mock_resp):
        with pytest.raises(YouPIAdapterError):
            client.create_session(
                order_id="ORD-101",
                amount=100,
                currency="INR",
                customer_name="Test",
                customer_email="test@test.com",
                customer_phone="9999999999"
            )

    log_output = caplog.text
    # Verify PII does not appear in cleartext in logs
    assert "user.name@testdomain.com" not in log_output
    assert "buyer99@upi" not in log_output
    assert "987654321012" not in log_output
    assert "u***@testdomain.com" in log_output
    assert "b***@upi" in log_output
