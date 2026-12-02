import re
from rest_framework import serializers
from .models import ContactEnquiry

PHONE_REGEX = re.compile(r'^\+?[0-9\s\-()]{7,20}$')

class ContactEnquirySerializer(serializers.ModelSerializer):
    message = serializers.CharField(max_length=5000)
    website = serializers.CharField(required=False, allow_blank=True, default='', write_only=True) # Honeypot

    class Meta:
        model = ContactEnquiry
        fields = ['id', 'name', 'email', 'phone', 'subject', 'message', 'website']

    def validate_name(self, value):
        val = value.strip()
        if not val:
            raise serializers.ValidationError("Name cannot be empty.")
        return val

    def validate_email(self, value):
        return value.strip().lower()

    def validate_phone(self, value):
        val = value.strip()
        if val and not PHONE_REGEX.match(val):
            raise serializers.ValidationError("Enter a valid telephone number (7-20 digits).")
        return val

    def validate_subject(self, value):
        val = value.strip()
        if not val:
            raise serializers.ValidationError("Subject cannot be empty.")
        return val

    def validate_message(self, value):
        val = value.strip()
        if not val:
            raise serializers.ValidationError("Message cannot be empty.")
        return val
