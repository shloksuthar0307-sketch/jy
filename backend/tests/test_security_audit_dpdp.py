import pytest
from rest_framework import status
from django.urls import reverse
from django.core.cache import cache
from apps.core.models import User, Address, AuditLog
from apps.orders.models import Cart, CartItem, Order
from apps.products.models import Product, Category

from rest_framework.test import APIClient

@pytest.mark.django_db
class TestDPDPSecurityMeasures:
    def setup_method(self):
        cache.clear()
        self.client = APIClient()

    def test_dpdp_account_erasure_success(self):
        user = User.objects.create_user(
            email='erasure_test@example.com',
            password='ComplexPassword123!',
            first_name='Ananya',
            last_name='Patel',
            phone='+919876543210'
        )
        address = Address.objects.create(
            user=user,
            full_name='Ananya Patel',
            phone='+919876543210',
            street_line1='102 SG Highway',
            city='Ahmedabad',
            state='Gujarat',
            postal_code='380054'
        )
        cart = Cart.objects.create(user=user)

        self.client.force_authenticate(user=user)
        response = self.client.delete(
            reverse('auth_profile'),
            {'confirm_password': 'ComplexPassword123!'},
            format='json',
        )

        assert response.status_code == status.HTTP_200_OK
        assert 'erased' in response.data['message'].lower()

        # Verify User state
        user.refresh_from_db()
        assert user.is_active is False
        assert user.first_name == 'Deactivated'
        assert user.last_name == 'User'
        assert user.phone == ''

        # Verify Address erased
        assert Address.objects.filter(user=user).count() == 0

        # Verify Cart erased
        assert Cart.objects.filter(user=user).count() == 0

        # Verify Audit Log recorded
        log = AuditLog.objects.filter(user=user, action='DPDP_DATA_ERASURE').first()
        assert log is not None
        assert 'DPDP' in log.changes_json.get('reason', '')

    def test_dpdp_account_erasure_superuser_protected(self):
        superuser = User.objects.create_superuser(
            email='superadmin@example.com',
            password='AdminPassword123!'
        )
        self.client.force_authenticate(user=superuser)
        response = self.client.delete(reverse('auth_profile'))

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        superuser.refresh_from_db()
        assert superuser.is_active is True

    def test_dpdp_account_erasure_requires_auth(self):
        response = self.client.delete(reverse('auth_profile'))
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_order_views_throttling_configured(self):
        from apps.orders.views import OrderListView, OrderDetailView
        from apps.core.throttling import CartThrottle

        assert CartThrottle in OrderListView.throttle_classes
        assert CartThrottle in OrderDetailView.throttle_classes
