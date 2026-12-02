import hmac
import hashlib
import json
import logging
import time
from decimal import Decimal
from typing import Optional
import requests
from django.conf import settings
from .sanitizer import sanitize_log_text

logger = logging.getLogger('security')


class YouPIAdapterError(Exception):
    """Custom exception raised when communication with YouPI-PG fails."""
    def __init__(self, message, status_code=None, response_data=None):
        super().__init__(message)
        self.status_code = status_code
        self.response_data = response_data


class YouPIClient:
    """
    HTTP Client for interacting with the self-hosted YouPI-PG Payment Gateway REST API.
    Handles session creation, status polling, and cancellation with strict Decimal precision.
    """
    def __init__(
        self,
        base_url=None,
        checkout_url=None,
        merchant_id=None,
        merchant_key=None,
        webhook_secret=None,
        timeout=None
    ):
        self.base_url = (base_url or getattr(settings, 'YOUPI_BASE_URL', 'http://localhost:6100')).rstrip('/')
        self.checkout_url = (checkout_url or getattr(settings, 'YOUPI_CHECKOUT_URL', 'http://localhost:7000')).rstrip('/')
        self.merchant_id = merchant_id or getattr(settings, 'YOUPI_MERCHANT_ID', '')
        self.merchant_key = merchant_key or getattr(settings, 'YOUPI_MERCHANT_KEY', '')
        self.webhook_secret = webhook_secret or getattr(settings, 'YOUPI_WEBHOOK_SECRET', '')
        self.timeout = timeout or getattr(settings, 'YOUPI_TIMEOUT_SECONDS', 10)

    def _headers(self, idempotency_key=None):
        headers = {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'X-Merchant-Id': str(self.merchant_id),
            'X-Merchant-Key': str(self.merchant_key),
        }
        if idempotency_key:
            headers['Idempotency-Key'] = str(idempotency_key)
        return headers

    def create_session(
        self,
        order_id,
        amount: Decimal,
        currency='INR',
        customer_name=None,
        customer_email=None,
        customer_phone=None,
        description=None,
        return_url=None,
        metadata=None,
        idempotency_key=None
    ):
        """
        Creates an active UPI payment session on YouPI-PG.
        Amount must be a Decimal representing rupees.
        """
        endpoint = f"{self.base_url}/api/v1/payments"
        amount_str = f"{Decimal(str(amount)):.2f}"

        payload = {
            'orderId': str(order_id),
            'amount': amount_str,
            'currency': currency.upper(),
            'customer': {
                'name': customer_name or 'Valued Customer',
                'email': customer_email or '',
                'phoneNumber': customer_phone or ''
            },
            'description': description or f"Jyoti Engineering Order {order_id}",
            'returnUrl': return_url or getattr(settings, 'YOUPI_RETURN_URL', 'http://localhost:5173/payment-callback'),
            'metadata': metadata or {}
        }

        try:
            resp = requests.post(
                endpoint,
                headers=self._headers(idempotency_key=idempotency_key),
                json=payload,
                timeout=self.timeout
            )
        except requests.RequestException as e:
            logger.error(f"YouPI Gateway network error connecting to {endpoint}: {e}")
            raise YouPIAdapterError(f"Gateway connection failure: {e}")

        if resp.status_code not in (200, 201):
            safe_text = sanitize_log_text(resp.text[:500]) if resp.text else ''
            logger.error(f"YouPI Gateway returned HTTP {resp.status_code}: {safe_text}")
            raise YouPIAdapterError(
                f"Gateway error (HTTP {resp.status_code}): {safe_text}",
                status_code=resp.status_code,
                response_data=safe_text
            )

        try:
            data = resp.json()
        except ValueError:
            raise YouPIAdapterError("Invalid JSON received from YouPI Gateway.")

        # Ensure checkout URL points to configured checkout portal if gateway returned relative or default
        checkout_url = data.get('checkoutUrl') or f"{self.checkout_url}/checkout/{data.get('paymentId')}"

        return {
            'payment_id': data.get('paymentId'),
            'order_id': data.get('orderId'),
            'amount': Decimal(str(data.get('amount', amount_str))),
            'currency': data.get('currency', currency),
            'status': data.get('status', 'INITIATED'),
            'checkout_url': checkout_url,
            'expires_at': data.get('expiresAt'),
            'raw': data
        }

    def get_status(self, gateway_payment_id):
        """
        Fetches the latest payment session state directly from YouPI-PG.
        """
        endpoint = f"{self.base_url}/api/v1/payments/{gateway_payment_id}"
        try:
            resp = requests.get(
                endpoint,
                headers=self._headers(),
                timeout=self.timeout
            )
        except requests.RequestException as e:
            logger.error(f"YouPI Gateway error fetching status for {gateway_payment_id}: {e}")
            raise YouPIAdapterError(f"Gateway status query failure: {e}")

        if resp.status_code != 200:
            raise YouPIAdapterError(
                f"Gateway returned HTTP {resp.status_code} on status lookup",
                status_code=resp.status_code
            )

        return resp.json()

    def cancel_session(self, gateway_payment_id, reason=None):
        """
        Cancels an active or pending payment session on YouPI-PG.
        """
        endpoint = f"{self.base_url}/api/v1/checkout/{gateway_payment_id}/cancel"
        try:
            resp = requests.post(
                endpoint,
                headers=self._headers(),
                json={'reason': reason or 'Cancelled by user/system'},
                timeout=self.timeout
            )
            return resp.status_code in (200, 204)
        except requests.RequestException as e:
            logger.warning(f"Could not cancel YouPI session {gateway_payment_id}: {e}")
            return False

    def check_gateway_health(self):
        """
        Probes the YouPI Payment API port/endpoint. Returns status, latency_ms, and details.
        """
        start = time.time()
        endpoint = f"{self.base_url}/api/v1/payments"
        try:
            # Send an empty or OPTIONS/GET request to evaluate responsiveness
            resp = requests.get(f"{self.base_url}/health", timeout=3)
            latency = int((time.time() - start) * 1000)
            if resp.status_code in (200, 204):
                return {'status': 'HEALTHY', 'latency_ms': latency, 'code': resp.status_code}
            return {'status': 'DEGRADED', 'latency_ms': latency, 'code': resp.status_code}
        except requests.RequestException:
            # Try testing root or API path
            try:
                resp = requests.options(endpoint, timeout=3)
                latency = int((time.time() - start) * 1000)
                return {'status': 'HEALTHY', 'latency_ms': latency, 'code': resp.status_code}
            except requests.RequestException as err:
                return {'status': 'DOWN', 'latency_ms': None, 'error': str(err)}

    def check_checkout_health(self):
        """
        Probes the YouPI Checkout Portal port/endpoint. Returns status, latency_ms, and details.
        """
        start = time.time()
        try:
            resp = requests.get(self.checkout_url, timeout=3)
            latency = int((time.time() - start) * 1000)
            if resp.status_code < 500:
                return {'status': 'HEALTHY', 'latency_ms': latency, 'code': resp.status_code}
            return {'status': 'DEGRADED', 'latency_ms': latency, 'code': resp.status_code}
        except requests.RequestException as err:
            return {'status': 'DOWN', 'latency_ms': None, 'error': str(err)}


def verify_webhook_signature(
    raw_body: bytes,
    signature_v1: Optional[str] = None,
    signature_v2: Optional[str] = None,
    timestamp: Optional[str] = None,
    secret: Optional[str] = None,
    tolerance_seconds: int = 300
) -> bool:
    """
    Cryptographically verifies the HMAC-SHA256 signature of an inbound webhook from YouPI-PG.
    Accepts ONLY V2 signatures (timestamp.rawBody HMAC with replay window).
    Rejects V1-only requests or requests without a valid timestamp.
    """
    webhook_secret = secret or getattr(settings, 'YOUPI_WEBHOOK_SECRET', '')
    if not webhook_secret:
        logger.error("YOUPI_WEBHOOK_SECRET is not configured. Webhook rejected.")
        return False

    # Enforce V2 signature requirement: V1 only is rejected
    if not signature_v2 or not timestamp:
        logger.warning("Webhook rejected: V2 signature (X-Gateway-Signature-V2) and timestamp are required.")
        return False

    secret_bytes = webhook_secret.encode('utf-8')

    try:
        ts_ms = int(timestamp)
        current_ms = int(time.time() * 1000)
        diff_ms = abs(current_ms - ts_ms)
        if diff_ms > tolerance_seconds * 1000:
            logger.warning(f"Webhook V2 timestamp {ts_ms} outside tolerance window ({diff_ms}ms drift).")
            return False

        raw_str = raw_body.decode('utf-8')
        v2_content = f"{timestamp}.{raw_str}".encode('utf-8')
        expected_v2 = hmac.new(secret_bytes, v2_content, hashlib.sha256).hexdigest()
        clean_v2 = signature_v2.replace('sha256=', '').strip()

        return hmac.compare_digest(expected_v2, clean_v2)
    except (ValueError, TypeError) as e:
        logger.warning(f"Failed parsing V2 webhook signature or timestamp: {e}")
        return False
