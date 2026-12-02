import io
import secrets
from decimal import Decimal
from datetime import timedelta
import pytest
from django.utils import timezone
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient
from apps.core.models import User
from apps.products.models import Category
from apps.quotations.models import QuoteRequest, Quotation, QuotationItem, QuoteAttachment
from apps.orders.models import Order

@pytest.fixture
def api_client():
    return APIClient()

@pytest.fixture
def quote_customer(db):
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    return User.objects.create_user(
        email="quote_customer@example.com",
        password=pwd,
        first_name="Meera",
        last_name="Desai",
        role="CUSTOMER"
    )

@pytest.fixture
def other_customer(db):
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    return User.objects.create_user(
        email="other_client@example.com",
        password=pwd,
        first_name="Other",
        last_name="Client",
        role="CUSTOMER"
    )

@pytest.fixture
def quote_admin(db):
    pwd = secrets.token_urlsafe(16) + "Aa1!"
    return User.objects.create_superuser(
        email="quote_admin@example.com",
        password=pwd,
        first_name="Admin",
        last_name="Estimator"
    )

@pytest.fixture
def sample_category(db):
    return Category.objects.create(name="CNC Partition Walls", slug="cnc-partition-walls", display_order=1)

@pytest.fixture
def prepared_quote_request(db, quote_customer, sample_category):
    qr = QuoteRequest.objects.create(
        quote_number="JY-QR-2026-TEST",
        user=quote_customer,
        customer_name="Meera Desai",
        customer_email=quote_customer.email,
        customer_phone="+919876543210",
        category=sample_category,
        dimensions_text="2800mm x 1400mm",
        project_location="Ahmedabad, Gujarat",
        status="Sent to Customer"
    )
    quotation = Quotation.objects.create(
        quotation_number="JY-QT-2026-TEST",
        quote_request=qr,
        subtotal=Decimal("45000.00"),
        tax_amount=Decimal("8100.00"),
        shipping_amount=Decimal("1500.00"),
        total_amount=Decimal("54600.00"),
        valid_until=timezone.now().date() + timedelta(days=14)
    )
    QuotationItem.objects.create(
        quotation=quotation,
        description="Laser cut CNC brass screen",
        quantity=1,
        unit_price=Decimal("45000.00"),
        total_price=Decimal("45000.00")
    )
    return qr

@pytest.mark.django_db
def test_quote_acceptance_idempotency_and_expiration(api_client, quote_customer, prepared_quote_request, quote_admin):
    api_client.force_authenticate(user=quote_customer)

    # 1. Accept quote
    res_accept1 = api_client.post(f'/api/v1/quotes/my-quotes/{prepared_quote_request.id}/respond/', {'action': 'ACCEPT'})
    assert res_accept1.status_code == 200
    order_num = res_accept1.data['order_number']
    assert Order.objects.filter(order_number=order_num).count() == 1

    # 2. Second accept request (double submit) must NOT create a second order
    res_accept2 = api_client.post(f'/api/v1/quotes/my-quotes/{prepared_quote_request.id}/respond/', {'action': 'ACCEPT'})
    assert res_accept2.status_code == 200
    assert Order.objects.filter(order_number=order_num).count() == 1

    # 3. Attempting to re-prepare a converted quotation must be blocked
    api_client.force_authenticate(user=quote_admin)
    res_reprep = api_client.post(f'/api/v1/quotes/admin/quotes/{prepared_quote_request.id}/prepare/', {
        'items': [{'description': 'Extra item', 'quantity': 1, 'unit_price': 1000}],
        'admin_notes': 'Trying to re-prepare'
    })
    assert res_reprep.status_code == 400

@pytest.mark.django_db
def test_expired_quotation_cannot_be_accepted(api_client, quote_customer, prepared_quote_request):
    # Set quotation valid_until to past
    quotation = prepared_quote_request.quotation
    quotation.valid_until = timezone.now().date() - timedelta(days=1)
    quotation.save()

    api_client.force_authenticate(user=quote_customer)
    res = api_client.post(f'/api/v1/quotes/my-quotes/{prepared_quote_request.id}/respond/', {'action': 'ACCEPT'})
    assert res.status_code == 400
    assert 'expired' in res.data['error']

@pytest.mark.django_db
def test_quote_file_upload_validation_and_download_security(api_client, quote_customer, other_customer, quote_admin, sample_category):
    api_client.force_authenticate(user=quote_customer)

    base_payload = {
        'category_id': str(sample_category.id),
        'customer_name': 'Meera Desai',
        'customer_email': 'meera@example.com',
        'customer_phone': '+919876543210',
        'dimensions_text': '2000mm x 1000mm',
        'project_location': 'Ahmedabad',
    }

    # 1. Disallowed extension (.exe)
    exe_file = SimpleUploadedFile("malicious.exe", b"MZexecutable_binary", content_type="application/x-msdownload")
    payload_bad_ext = dict(base_payload)
    payload_bad_ext['attachments'] = exe_file
    res_bad_ext = api_client.post('/api/v1/quotes/', payload_bad_ext, format='multipart')
    assert res_bad_ext.status_code == 400

    # 2. Fake extension (exe renamed to .pdf)
    fake_pdf = SimpleUploadedFile("fake.pdf", b"MZexecutable_binary_in_pdf", content_type="application/pdf")
    payload_fake = dict(base_payload)
    payload_fake['attachments'] = fake_pdf
    res_fake = api_client.post('/api/v1/quotes/', payload_fake, format='multipart')
    assert res_fake.status_code == 400

    # 3. Valid PDF upload
    valid_pdf = SimpleUploadedFile("architectural_plan.pdf", b"%PDF-1.4 valid pdf content here", content_type="application/pdf")
    payload_valid = dict(base_payload)
    payload_valid['attachments'] = valid_pdf
    res_valid = api_client.post('/api/v1/quotes/', payload_valid, format='multipart')
    assert res_valid.status_code == 201
    quote_id = res_valid.data['id']

    # Get created attachment
    qr = QuoteRequest.objects.get(id=quote_id)
    attachment = qr.attachments.first()
    assert attachment is not None

    # 4. Download authorization: Other user cannot download (403)
    api_client.force_authenticate(user=other_customer)
    res_down_forbidden = api_client.get(f'/api/v1/quotes/attachments/{attachment.id}/download/')
    assert res_down_forbidden.status_code == 403

    # 5. Owner can download (200)
    api_client.force_authenticate(user=quote_customer)
    res_down_owner = api_client.get(f'/api/v1/quotes/attachments/{attachment.id}/download/')
    assert res_down_owner.status_code == 200
    assert res_down_owner['X-Content-Type-Options'] == 'nosniff'

    # 6. Staff can download (200)
    api_client.force_authenticate(user=quote_admin)
    res_down_staff = api_client.get(f'/api/v1/quotes/attachments/{attachment.id}/download/')
    assert res_down_staff.status_code == 200
