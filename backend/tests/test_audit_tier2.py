import secrets
import os
import io
from decimal import Decimal
from datetime import timedelta
import pytest
from django.utils import timezone
from django.conf import settings
from django.core.cache import cache
from django.core import mail
from django.contrib.auth.tokens import default_token_generator
from django.utils.http import urlsafe_base64_encode
from django.utils.encoding import force_bytes
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient
from rest_framework import status
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.token_blacklist.models import OutstandingToken, BlacklistedToken

from apps.core.models import User, Address, AuditLog
from apps.products.models import Category, Product
from apps.orders.models import Cart, CartItem, Order, OrderItem
from apps.quotations.models import QuoteRequest, Quotation, QuotationItem

@pytest.fixture
def api_client():
    return APIClient()

@pytest.fixture
def auth_user(db):
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    user = User.objects.create_user(
        email=f"user_{secrets.token_hex(4)}@example.com",
        password=pwd,
        first_name="TierTwo",
        last_name="Tester",
        role="CUSTOMER",
        is_verified=True
    )
    user._raw_password = pwd
    return user

@pytest.fixture
def staff_user(db):
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    user = User.objects.create_user(
        email=f"staff_{secrets.token_hex(4)}@example.com",
        password=pwd,
        first_name="Staff",
        last_name="Auditor",
        role="STAFF",
        is_verified=True
    )
    user._raw_password = pwd
    return user

@pytest.fixture
def admin_user(db):
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    user = User.objects.create_user(
        email=f"admin_{secrets.token_hex(4)}@example.com",
        password=pwd,
        first_name="Admin",
        last_name="Director",
        role="ADMIN",
        is_verified=True
    )
    user._raw_password = pwd
    return user

@pytest.fixture
def sample_category(db):
    return Category.objects.create(name="Architectural Metal", slug=f"metal-{secrets.token_hex(4)}", display_order=1)

# --- M1: Password change revokes tokens & inactive user check ---

@pytest.mark.django_db
def test_m1_password_change_revokes_outstanding_tokens(api_client, auth_user):
    # Log in to get tokens
    login_res = api_client.post('/api/v1/auth/login/', {
        'email': auth_user.email,
        'password': auth_user._raw_password
    })
    assert login_res.status_code == status.HTTP_200_OK
    refresh_token_cookie = login_res.cookies.get('refresh_token').value

    # Change password
    api_client.force_authenticate(user=auth_user)
    new_pwd = "BrandNewPassword123!"
    change_res = api_client.post('/api/v1/auth/password/change/', {
        'old_password': auth_user._raw_password,
        'new_password': new_pwd,
        'confirm_password': new_pwd
    })
    assert change_res.status_code == status.HTTP_200_OK

    # Attempt to refresh with old refresh token -> must fail
    api_client.force_authenticate(user=None)
    api_client.cookies['refresh_token'] = refresh_token_cookie
    refresh_res = api_client.post('/api/v1/auth/token/refresh/', {})
    assert refresh_res.status_code == status.HTTP_401_UNAUTHORIZED

@pytest.mark.django_db
def test_m1_inactive_user_token_refresh_blocked(api_client, auth_user):
    # Log in
    login_res = api_client.post('/api/v1/auth/login/', {
        'email': auth_user.email,
        'password': auth_user._raw_password
    })
    assert login_res.status_code == status.HTTP_200_OK

    # Deactivate user
    auth_user.is_active = False
    auth_user.save()

    # Attempt refresh
    api_client.cookies = login_res.cookies
    refresh_res = api_client.post('/api/v1/auth/token/refresh/', {})
    assert refresh_res.status_code == status.HTTP_401_UNAUTHORIZED
    assert 'inactive' in refresh_res.data['error'].lower()

# --- M3: Password Reset & Email Verification ---

@pytest.mark.django_db
def test_m3_password_reset_flow(api_client, auth_user):
    mail.outbox = []

    # 1. Request reset
    req_res = api_client.post('/api/v1/auth/password/reset/', {'email': auth_user.email})
    assert req_res.status_code == status.HTTP_200_OK
    assert len(mail.outbox) == 1
    assert "Password Reset" in mail.outbox[0].subject

    # 2. Token & uid generation
    uid = urlsafe_base64_encode(force_bytes(auth_user.pk))
    token = default_token_generator.make_token(auth_user)

    # 3. Confirm reset
    new_pwd = "ResetSecurePassword999!"
    confirm_res = api_client.post('/api/v1/auth/password/reset/confirm/', {
        'uid': uid,
        'token': token,
        'new_password': new_pwd
    })
    assert confirm_res.status_code == status.HTTP_200_OK

    # 4. Verify login with new password
    auth_user.refresh_from_db()
    assert auth_user.check_password(new_pwd)

@pytest.mark.django_db
def test_m3_email_verification_flow(api_client, auth_user):
    from django.core.cache import cache
    cache.clear()
    auth_user.is_verified = False
    auth_user.save()

    uid = urlsafe_base64_encode(force_bytes(auth_user.pk))
    from django.core.signing import TimestampSigner
    signer = TimestampSigner(salt='email-verification')
    token = signer.sign(str(auth_user.pk))

    verify_res = api_client.post('/api/v1/auth/verify-email/', {'uid': uid, 'token': token})
    assert verify_res.status_code == status.HTTP_200_OK
    assert verify_res.data['is_verified'] is True

    auth_user.refresh_from_db()
    assert auth_user.is_verified is True

# --- M4: CSP Active Header Check ---

@pytest.mark.django_db
def test_m4_csp_header_emitted(api_client):
    res = api_client.get('/api/v1/products/')
    assert 'Content-Security-Policy' in res.headers
    csp = res.headers['Content-Security-Policy']
    assert "default-src 'self'" in csp
    assert "frame-ancestors 'none'" in csp

# --- M5: Storage Abuse Protections ---

@pytest.mark.django_db
def test_m5_additional_notes_and_contact_message_length_enforced(api_client, sample_category):
    long_text = "A" * 5001

    # Contact message > 5000 chars rejected
    contact_res = api_client.post('/api/v1/contact/', {
        'name': 'Length Tester',
        'email': 'length@example.com',
        'subject': 'Testing limit',
        'message': long_text
    })
    assert contact_res.status_code == status.HTTP_400_BAD_REQUEST

    # Quote additional_notes > 5000 chars rejected
    quote_res = api_client.post('/api/v1/quotes/', {
        'category_id': str(sample_category.id),
        'customer_name': 'Tester',
        'customer_email': 'tester@example.com',
        'customer_phone': '9876543210',
        'dimensions_text': '100x100 cm',
        'project_location': 'Ahmedabad',
        'additional_notes': long_text
    })
    assert quote_res.status_code == status.HTTP_400_BAD_REQUEST

@pytest.mark.django_db
def test_m5_cad_headers_and_file_type_derivation(api_client, sample_category):
    # Valid DXF file
    valid_dxf = SimpleUploadedFile(
        "design.dxf",
        b"0\nSECTION\n2\nHEADER\n0\nENDSEC\n0\nEOF\n",
        content_type="arbitrary/spoofed"
    )

    quote_res = api_client.post('/api/v1/quotes/', {
        'category_id': str(sample_category.id),
        'customer_name': 'CAD Tester',
        'customer_email': 'cad@example.com',
        'customer_phone': '9876543210',
        'dimensions_text': '200x100 cm',
        'project_location': 'Surat',
        'attachments': [valid_dxf]
    }, format='multipart')
    assert quote_res.status_code == status.HTTP_201_CREATED

    qr = QuoteRequest.objects.get(id=quote_res.data['id'])
    attachment = qr.attachments.first()
    # file_type must be derived as image/vnd.dxf, not client-spoofed arbitrary/spoofed
    assert attachment.file_type == 'image/vnd.dxf'

    # Fake STEP file with invalid content rejected
    fake_step = SimpleUploadedFile(
        "part.step",
        b"Random text that is not ISO-10303",
        content_type="model/step"
    )
    fake_res = api_client.post('/api/v1/quotes/', {
        'category_id': str(sample_category.id),
        'customer_name': 'Fake Tester',
        'customer_email': 'fake@example.com',
        'customer_phone': '9876543210',
        'dimensions_text': '200x100 cm',
        'project_location': 'Surat',
        'attachments': [fake_step]
    }, format='multipart')
    assert fake_res.status_code == status.HTTP_400_BAD_REQUEST

# --- M6: Error Masking in Custom Exception Handler ---

def test_m6_value_error_exception_masked():
    from jyoti_backend.exceptions import custom_exception_handler
    exc = ValueError("Secret internal database password or path leak")
    res = custom_exception_handler(exc, {})
    assert res.status_code == status.HTTP_400_BAD_REQUEST
    assert res.data['error'] == 'Invalid request parameters.'
    assert "Secret internal" not in res.data['error']

# --- M7: Checkout Shipping Address Validation ---

@pytest.mark.django_db
def test_m7_checkout_requires_valid_shipping_address(api_client, auth_user, sample_category):
    api_client.force_authenticate(user=auth_user)
    prod = Product.objects.create(
        category=sample_category, title="Mirror A", slug=f"mirror-{secrets.token_hex(4)}",
        sku=f"SKU-{secrets.token_hex(3)}", purchase_mode="buy_now",
        base_price=Decimal("1200.00"), track_inventory=False, is_active=True
    )
    api_client.post('/api/v1/cart/items/', {'product_id': str(prod.id), 'quantity': 1})

    # 1. Missing shipping_address_id
    res_missing = api_client.post('/api/v1/orders/checkout/', {})
    assert res_missing.status_code == status.HTTP_400_BAD_REQUEST

    # 2. Foreign / nonexistent shipping_address_id
    fake_uuid = "11111111-2222-3333-4444-555555555555"
    res_fake = api_client.post('/api/v1/orders/checkout/', {'shipping_address_id': fake_uuid})
    assert res_fake.status_code == status.HTTP_400_BAD_REQUEST

# --- M8: Quote State Corruption Rejected ---

@pytest.mark.django_db
def test_m8_quote_reject_invalid_state_blocked(api_client, auth_user, sample_category):
    api_client.force_authenticate(user=auth_user)

    qr = QuoteRequest.objects.create(
        quote_number=f"JY-QR-{secrets.token_hex(3).upper()}",
        user=auth_user,
        customer_name="Quote User",
        customer_email=auth_user.email,
        customer_phone="9876543210",
        category=sample_category,
        dimensions_text="150x150 cm",
        project_location="Ahmedabad",
        status='Converted to Order'  # Already converted!
    )

    # Attempt to REJECT a converted quote
    res = api_client.post(f'/api/v1/quotes/my-quotes/{qr.id}/respond/', {'action': 'REJECT'})
    assert res.status_code == status.HTTP_400_BAD_REQUEST
    assert 'cannot be rejected' in res.data['error']

# --- M9: Admin Controls and Audit Logging ---

@pytest.mark.django_db
def test_m9_staff_cannot_cancel_refund_and_admin_creates_audit_log(api_client, staff_user, admin_user, auth_user):
    order = Order.objects.create(
        order_number=f"JY-ORD-{secrets.token_hex(3).upper()}",
        user=auth_user,
        status='Confirmed',
        payment_status='Paid',
        subtotal=Decimal("5000.00"),
        total_amount=Decimal("5900.00")
    )

    # 1. Staff attempts to cancel order -> 403 Forbidden
    api_client.force_authenticate(user=staff_user)
    res_staff = api_client.patch(f'/api/v1/admin/orders/{order.id}/status/', {'status': 'Cancelled'})
    assert res_staff.status_code == status.HTTP_403_FORBIDDEN
    assert 'Only administrators' in res_staff.data['error']

    # 2. Admin cancels order -> 200 OK & AuditLog entry created
    api_client.force_authenticate(user=admin_user)
    res_admin = api_client.patch(f'/api/v1/admin/orders/{order.id}/status/', {'status': 'Cancelled'})
    assert res_admin.status_code == status.HTTP_200_OK

    audit = AuditLog.objects.filter(model_name='Order', object_id=str(order.id)).first()
    assert audit is not None
    assert audit.user == admin_user
    assert audit.action == 'ORDER_STATUS_CANCELLED'
    assert audit.changes_json['new_status'] == 'Cancelled'
