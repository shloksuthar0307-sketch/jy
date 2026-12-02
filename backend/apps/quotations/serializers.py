import re
from decimal import Decimal
from django.utils import timezone
from rest_framework import serializers
from .models import QuoteRequest, QuoteAttachment, Quotation, QuotationItem
from apps.products.serializers import CategorySerializer
from apps.orders.pricing import quantize_money

PHONE_REGEX = re.compile(r'^\+?[0-9\s\-()]{7,20}$')

class QuoteAttachmentSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = QuoteAttachment
        fields = ['id', 'url', 'file_name', 'file_type', 'uploaded_at']

    def get_url(self, obj):
        from django.urls import reverse
        return reverse('quote_attachment_download', kwargs={'pk': obj.id})

class QuotationItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = QuotationItem
        fields = ['id', 'description', 'quantity', 'unit_price', 'total_price']

class QuotationSerializer(serializers.ModelSerializer):
    items = QuotationItemSerializer(many=True, read_only=True)

    class Meta:
        model = Quotation
        fields = [
            'id', 'quotation_number', 'admin_notes', 'subtotal',
            'tax_amount', 'shipping_amount', 'total_amount',
            'valid_until', 'created_at', 'items'
        ]

class QuoteRequestSerializer(serializers.ModelSerializer):
    category = CategorySerializer(read_only=True)
    attachments = QuoteAttachmentSerializer(many=True, read_only=True)
    quotation = QuotationSerializer(read_only=True)

    class Meta:
        model = QuoteRequest
        fields = [
            'id', 'quote_number', 'customer_name', 'customer_email', 'customer_phone',
            'category', 'dimensions_text', 'material_preference', 'finish_preference',
            'installation_required', 'project_location', 'additional_notes',
            'status', 'created_at', 'updated_at', 'attachments', 'quotation'
        ]
        read_only_fields = ['id', 'quote_number', 'status', 'created_at', 'updated_at']

class QuoteSubmitSerializer(serializers.Serializer):
    category_id = serializers.UUIDField()
    customer_name = serializers.CharField(max_length=200, min_length=1)
    customer_email = serializers.EmailField()
    customer_phone = serializers.CharField(max_length=20)
    dimensions_text = serializers.CharField(max_length=255, min_length=1)
    material_preference = serializers.CharField(max_length=200, required=False, allow_blank=True, default='')
    finish_preference = serializers.CharField(max_length=200, required=False, allow_blank=True, default='')
    installation_required = serializers.BooleanField(default=False)
    project_location = serializers.CharField(max_length=255, min_length=1)
    additional_notes = serializers.CharField(required=False, allow_blank=True, default='', max_length=5000)
    website = serializers.CharField(required=False, allow_blank=True, default='') # Honeypot

    def validate_customer_email(self, value):
        return value.strip().lower()

    def validate_customer_phone(self, value):
        val = value.strip()
        if not PHONE_REGEX.match(val):
            raise serializers.ValidationError("Enter a valid telephone number (7-20 digits).")
        return val

class QuotationItemInputSerializer(serializers.Serializer):
    description = serializers.CharField(max_length=255, min_length=1)
    quantity = serializers.IntegerField(min_value=1, max_value=1000)
    unit_price = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal('0.00'))

class AdminPrepareQuotationSerializer(serializers.Serializer):
    items = QuotationItemInputSerializer(many=True)
    admin_notes = serializers.CharField(required=False, allow_blank=True, default='')
    tax_rate = serializers.DecimalField(max_digits=4, decimal_places=4, min_value=Decimal('0.00'), max_value=Decimal('0.50'), default=Decimal('0.18'))
    shipping_amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal('0.00'), default=Decimal('0.00'))
    valid_until = serializers.DateField(required=False, allow_null=True)

    def validate_items(self, value):
        if not value:
            raise serializers.ValidationError("At least one quotation item is required.")
        return value

    def validate_valid_until(self, value):
        if value and value < timezone.now().date():
            raise serializers.ValidationError("valid_until must be a valid future date.")
        return value
