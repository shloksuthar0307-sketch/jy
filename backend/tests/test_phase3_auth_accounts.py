import secrets
import pytest
from django.core.cache import cache
from rest_framework.test import APIClient
from apps.core.models import User, Address

@pytest.fixture
def api_client():
    return APIClient()

@pytest.fixture
def sample_customer(db):
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    return User.objects.create_user(
        email="customer_regular@example.com",
        password=pwd,
        first_name="Regular",
        last_name="Customer",
        role="CUSTOMER"
    )

@pytest.fixture
def sample_staff(db):
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    return User.objects.create_user(
        email="staff_estimator@example.com",
        password=pwd,
        first_name="Staff",
        last_name="Estimator",
        role="STAFF"
    )

@pytest.mark.django_db
def test_email_case_insensitivity_and_weak_passwords(api_client):
    cache.clear()
    strong_pwd = secrets.token_urlsafe(16) + "Aa1!"

    # 1. Register with mixed case email
    reg_payload = {
        'email': 'Rohit@X.com',
        'password': strong_pwd,
        'first_name': 'Rohit',
        'last_name': 'Patel'
    }
    reg_res = api_client.post('/api/v1/auth/register/', reg_payload)
    assert reg_res.status_code == 201
    assert 'Registration request received' in reg_res.data.get('message', '')
    assert 'tokens' not in reg_res.data
    assert 'user' not in reg_res.data

    # 2. Login with all lowercase email
    login_res = api_client.post('/api/v1/auth/login/', {
        'email': 'rohit@x.com',
        'password': strong_pwd
    })
    assert login_res.status_code == 200
    assert 'access' in login_res.data['tokens']

    # 3. Duplicate registration with case variation returns generic message
    dup_res = api_client.post('/api/v1/auth/register/', {
        'email': 'ROHIT@X.COM',
        'password': strong_pwd,
        'first_name': 'Rohit',
        'last_name': 'Duplicate'
    })
    assert dup_res.status_code == 201
    assert "If this email is not registered" in dup_res.data.get("message", "")

    # 4. Weak/short passwords rejected
    weak_res = api_client.post('/api/v1/auth/register/', {
        'email': 'newuser@example.com',
        'password': 'short',
        'first_name': 'New',
        'last_name': 'User'
    })
    assert weak_res.status_code == 400

    # Common password rejected
    common_res = api_client.post('/api/v1/auth/register/', {
        'email': 'commonpass@example.com',
        'password': 'password12345',
        'first_name': 'Common',
        'last_name': 'User'
    })
    assert common_res.status_code == 400

@pytest.mark.django_db
def test_login_and_contact_throttles(api_client):
    cache.clear()
    # Login throttle: 5/min
    email = "throttle_test@example.com"
    for i in range(5):
        res = api_client.post('/api/v1/auth/login/', {'email': email, 'password': 'wrongpassword'})
        assert res.status_code in (401, 429)

    res_throttled = api_client.post('/api/v1/auth/login/', {'email': email, 'password': 'wrongpassword'})
    assert res_throttled.status_code == 429

    # Contact throttle: 5/hour
    contact_data = {
        'name': 'Enquiry Bot',
        'email': 'enquiry@example.com',
        'subject': 'Inquiry',
        'message': 'Testing rate limits'
    }
    for i in range(5):
        api_client.post('/api/v1/contact/', contact_data)

    res_contact_throttled = api_client.post('/api/v1/contact/', contact_data)
    assert res_contact_throttled.status_code == 429
    cache.clear()

@pytest.mark.django_db
def test_logout_blacklists_refresh_token(api_client, sample_customer):
    cache.clear()
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    sample_customer.set_password(pwd)
    sample_customer.save()

    login_res = api_client.post('/api/v1/auth/login/', {
        'email': sample_customer.email,
        'password': pwd
    })
    assert login_res.status_code == 200
    refresh_token = login_res.cookies.get('refresh_token').value

    # Logout with refresh token
    logout_res = api_client.post('/api/v1/auth/logout/', {'refresh': refresh_token})
    assert logout_res.status_code == 200

    # Attempt to use blacklisted refresh token
    api_client.cookies['refresh_token'] = refresh_token
    refresh_res = api_client.post('/api/v1/auth/token/refresh/', {})
    assert refresh_res.status_code == 401

@pytest.mark.django_db
def test_admin_endpoints_require_admin_or_staff_permissions(api_client, sample_customer, sample_staff):
    import uuid
    dummy_uuid = str(uuid.uuid4())
    admin_endpoints = [
        ('GET', '/api/v1/auth/admin/analytics/'),
        ('GET', '/api/v1/admin/orders/'),
        ('PATCH', f'/api/v1/admin/orders/{dummy_uuid}/status/'),
        ('GET', '/api/v1/quotes/admin/quotes/'),
        ('GET', f'/api/v1/quotes/admin/quotes/{dummy_uuid}/'),
        ('POST', f'/api/v1/quotes/admin/quotes/{dummy_uuid}/prepare/'),
    ]

    # Anonymous user: 401
    for method, path in admin_endpoints:
        res = getattr(api_client, method.lower())(path, {})
        assert res.status_code == 401, f"Expected 401 for anonymous on {path}, got {res.status_code}"

    # Customer user: 403
    api_client.force_authenticate(user=sample_customer)
    for method, path in admin_endpoints:
        res = getattr(api_client, method.lower())(path, {})
        assert res.status_code == 403, f"Expected 403 for customer on {path}, got {res.status_code}"

    # Staff user: allowed access (not 401 or 403)
    assert sample_staff.is_staff is True
    api_client.force_authenticate(user=sample_staff)
    res_analytics = api_client.get('/api/v1/auth/admin/analytics/')
    assert res_analytics.status_code == 200

@pytest.mark.django_db
def test_address_default_clearing(api_client, sample_customer):
    api_client.force_authenticate(user=sample_customer)

    # Address 1 as default
    res1 = api_client.post('/api/v1/auth/addresses/', {
        'full_name': 'Home 1',
        'phone': '+919876543210',
        'street_line1': '101 Street',
        'city': 'Ahmedabad',
        'state': 'Gujarat',
        'postal_code': '380015',
        'is_default': True
    })
    assert res1.status_code == 201
    addr1_id = res1.data['id']

    # Address 2 as default -> Address 1 is_default should become False
    res2 = api_client.post('/api/v1/auth/addresses/', {
        'full_name': 'Home 2',
        'phone': '+919876543210',
        'street_line1': '202 Street',
        'city': 'Ahmedabad',
        'state': 'Gujarat',
        'postal_code': '380015',
        'is_default': True
    })
    assert res2.status_code == 201

    addr1 = Address.objects.get(id=addr1_id)
    assert addr1.is_default is False
