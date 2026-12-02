import os
import io
from pathlib import Path
import pytest
from django.conf import settings
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from rest_framework.test import APIClient
from apps.products.models import Category
from apps.quotations.models import QuoteRequest, QuoteAttachment
from apps.quotations.views import validate_and_sanitize_file
from rest_framework.exceptions import ValidationError

@pytest.fixture(autouse=True)
def clear_cache():
    cache.clear()
    yield
    cache.clear()

@pytest.mark.django_db
def test_fake_dwg_with_null_bytes_rejected():
    fake_dwg = SimpleUploadedFile("part.dwg", b"AC10\x00\x00some_binary_junk", content_type="image/vnd.dwg")
    with pytest.raises(ValidationError, match="does not match real DWG header"):
        validate_and_sanitize_file(fake_dwg)

@pytest.mark.django_db
def test_valid_dwg_header_accepted():
    valid_dwg = SimpleUploadedFile("part.dwg", b"AC1032" + b"\x00" * 100, content_type="image/vnd.dwg")
    ext, clean_name = validate_and_sanitize_file(valid_dwg)
    assert ext == "dwg"
    assert clean_name == "part.dwg"

@pytest.mark.django_db
def test_fake_binary_dxf_rejected():
    fake_dxf = SimpleUploadedFile("drawing.dxf", b"0\nSECTION\x00\x01\x02binary", content_type="image/vnd.dxf")
    with pytest.raises(ValidationError, match="prohibited binary data"):
        validate_and_sanitize_file(fake_dxf)

@pytest.mark.django_db
def test_valid_dxf_text_accepted():
    valid_dxf = SimpleUploadedFile("drawing.dxf", b"0\nSECTION\n2\nHEADER\n0\nENDSEC\n0\nEOF\n", content_type="image/vnd.dxf")
    ext, clean_name = validate_and_sanitize_file(valid_dxf)
    assert ext == "dxf"

@pytest.mark.django_db
def test_quotation_daily_upload_quota():
    client = APIClient()
    cat = Category.objects.create(name="CNC Machining", slug="cnc-machining")
    
    # Pre-fill cache to simulate 20 uploads
    client_ip = "127.0.0.1"
    quota_key = f"quotation_daily_upload_quota_{client_ip}"
    cache.set(quota_key, 20, timeout=86400)

    pdf_file = SimpleUploadedFile("spec.pdf", b"%PDF-1.4 sample content", content_type="application/pdf")
    payload = {
        'customer_name': 'Test Customer',
        'customer_email': 'test@example.com',
        'customer_phone': '9876543210',
        'category_id': str(cat.id),
        'dimensions_text': '10x20x30 mm',
        'project_location': 'Ahmedabad',
        'attachments': [pdf_file]
    }
    resp = client.post('/api/v1/quotes/', payload, format='multipart', HTTP_X_FORWARDED_FOR=client_ip)
    assert resp.status_code == 429
    assert 'quota exceeded' in resp.data['error'].lower()

@pytest.mark.django_db
def test_purge_orphan_attachments_command(tmp_path, settings):
    media_dir = tmp_path / "media"
    attachments_dir = media_dir / "quotation_attachments"
    attachments_dir.mkdir(parents=True)
    settings.MEDIA_ROOT = media_dir

    cat = Category.objects.create(name="Laser Cutting", slug="laser-cutting")
    quote_req = QuoteRequest.objects.create(
        quote_number="JY-QR-2026-TEST1",
        customer_name="Alice",
        customer_email="alice@example.com",
        customer_phone="1234567890",
        category=cat,
        dimensions_text="100x100 mm",
        project_location="Ahmedabad"
    )

    # Valid file referenced in DB
    valid_file = attachments_dir / "valid_uuid.pdf"
    valid_file.write_bytes(b"%PDF-1.4 test")
    QuoteAttachment.objects.create(
        quote_request=quote_req,
        file="quotation_attachments/valid_uuid.pdf",
        file_name="valid.pdf",
        file_type="application/pdf"
    )

    # Orphan file not in DB
    orphan_file = attachments_dir / "orphan_uuid.pdf"
    orphan_file.write_bytes(b"%PDF-1.4 orphan")

    assert valid_file.exists()
    assert orphan_file.exists()

    # Run purge command
    out = io.StringIO()
    call_command("purge_orphan_attachments", stdout=out)

    assert valid_file.exists()
    assert not orphan_file.exists()
    assert "Deleted 1 orphan file(s)" in out.getvalue()

@pytest.mark.django_db
def test_quote_av_scan_fail_closed_when_enabled_and_no_scanner(settings):
    settings.QUOTE_AV_SCAN = True
    settings.AV_SCANNER_FUNCTION = None
    pdf = SimpleUploadedFile("spec.pdf", b"%PDF-1.4 valid", content_type="application/pdf")
    with pytest.raises(ValidationError, match="Antivirus scanning service is currently unavailable"):
        validate_and_sanitize_file(pdf)

@pytest.mark.django_db
def test_filename_sanitization_strips_leading_dots_and_limits_length(settings):
    settings.QUOTE_AV_SCAN = False
    dot_file = SimpleUploadedFile("...hidden_drawing.pdf", b"%PDF-1.4 test", content_type="application/pdf")
    ext, clean_name = validate_and_sanitize_file(dot_file)
    assert clean_name == "hidden_drawing.pdf"

    long_name = "a" * 100 + ".pdf"
    long_file = SimpleUploadedFile(long_name, b"%PDF-1.4 test", content_type="application/pdf")
    ext, clean_name = validate_and_sanitize_file(long_file)
    assert len(clean_name) <= 80
    assert clean_name.endswith(".pdf")

