from __future__ import annotations

import uuid
from typing import TYPE_CHECKING, ClassVar, cast

from django.db import models
from django.db.models.functions import Lower
from django.contrib.auth.models import AbstractUser, BaseUserManager

if TYPE_CHECKING:
    from django.db.models.expressions import Combinable


class UserManager(BaseUserManager["User"]):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError('The Email field must be set')
        email = self.normalize_email(email).strip().lower()
        user = self.model(email=email, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('role', 'ADMIN')
        return self.create_user(email, password, **extra_fields)

class User(AbstractUser):
    ROLE_CHOICES = (
        ('CUSTOMER', 'Customer'),
        ('STAFF', 'Staff / Estimator'),
        ('ADMIN', 'Super Administrator'),
        ('SUPER_ADMIN', 'Super Administrator'),
        ('PAYMENT_ADMIN', 'Payment Administrator'),
        ('FINANCE_ADMIN', 'Finance Administrator'),
        ('SUPPORT_ADMIN', 'Support Administrator'),
        ('VIEWER', 'Viewer (Read-Only)'),
    )
    username = None  # type: ignore
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email: models.EmailField[str | Combinable, str] = cast(
        "models.EmailField[str | Combinable, str]",
        models.EmailField(unique=True, db_index=True),
    )
    phone = models.CharField(max_length=20, blank=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='CUSTOMER')
    is_verified = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects: ClassVar[UserManager] = UserManager()  # type: ignore

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['first_name', 'last_name']

    class Meta:
        constraints = [
            models.UniqueConstraint(
                Lower('email'),
                name='unique_lower_email'
            )
        ]

    def save(self, *args, **kwargs):
        if self.email:
            self.email = self.email.strip().lower()
        staff_roles = {'STAFF', 'ADMIN', 'SUPER_ADMIN', 'PAYMENT_ADMIN', 'FINANCE_ADMIN', 'SUPPORT_ADMIN', 'VIEWER'}
        if self.role in staff_roles:
            self.is_staff = True
        else:
            self.is_staff = False
        if self.role in ('ADMIN', 'SUPER_ADMIN'):
            self.is_superuser = True
        else:
            self.is_superuser = False
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.email} ({self.role})"

class CustomerProfile(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    company_name = models.CharField(max_length=200, blank=True)
    gst_number = models.CharField(max_length=30, default='', blank=True)
    notes = models.TextField(blank=True)

    def __str__(self):
        return f"Profile of {self.user.email}"

class Address(models.Model):
    TYPE_CHOICES = (
        ('SHIPPING', 'Shipping Address'),
        ('BILLING', 'Billing Address'),
        ('BOTH', 'Shipping & Billing'),
    )
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='addresses')
    address_type = models.CharField(max_length=20, choices=TYPE_CHOICES, default='BOTH')
    full_name = models.CharField(max_length=200)
    phone = models.CharField(max_length=20)
    street_line1 = models.CharField(max_length=255)
    street_line2 = models.CharField(max_length=255, blank=True)
    city = models.CharField(max_length=100)
    state = models.CharField(max_length=100, default='Gujarat')
    postal_code = models.CharField(max_length=20)
    country = models.CharField(max_length=100, default='India')
    is_default = models.BooleanField(default=False)

    def __str__(self):
        return f"{self.full_name} - {self.city}, {self.state} ({self.postal_code})"

class AuditLog(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    action = models.CharField(max_length=100)
    model_name = models.CharField(max_length=100)
    object_id = models.CharField(max_length=100)
    timestamp = models.DateTimeField(auto_now_add=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    changes_json = models.JSONField(default=dict, blank=True)

    def __str__(self):
        return f"{self.action} on {self.model_name}:{self.object_id} at {self.timestamp}"
