import pytest
from rest_framework import status
from rest_framework.test import APIClient

from apps.core.models import Address, User


@pytest.mark.django_db
def test_aud003_address_list_unpaginated_and_ordered_default_first():
    user = User.objects.create_user(
        email="addr_order@example.com",
        password="Password123!",
        first_name="Aarav",
        last_name="Patel",
    )
    addr1 = Address.objects.create(
        user=user,
        full_name="Site Office",
        phone="9876543210",
        street_line1="101 Ring Road",
        city="Ahmedabad",
        state="Gujarat",
        postal_code="380015",
        is_default=False,
    )
    addr2 = Address.objects.create(
        user=user,
        full_name="Headquarters",
        phone="9876543211",
        street_line1="202 SG Highway",
        city="Ahmedabad",
        state="Gujarat",
        postal_code="380054",
        is_default=True,
    )

    client = APIClient()
    client.force_authenticate(user=user)
    res = client.get("/api/v1/auth/addresses/")

    assert res.status_code == status.HTTP_200_OK
    assert isinstance(res.data, list)
    assert len(res.data) == 2
    assert res.data[0]["id"] == str(addr2.id)
    assert res.data[1]["id"] == str(addr1.id)
