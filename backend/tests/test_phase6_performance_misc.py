import secrets
from decimal import Decimal
import pytest
from rest_framework.test import APIClient
from apps.products.models import Category, Product, ProductImage

@pytest.fixture
def api_client():
    return APIClient()

@pytest.mark.django_db
def test_product_list_n_plus_one_avoidance(api_client, django_assert_max_num_queries):
    cat = Category.objects.create(name="LED Mirrors", slug="led-mirrors-perf", display_order=1)

    # Create 10 products each with 2 images
    for i in range(10):
        p = Product.objects.create(
            category=cat,
            title=f"Mirror Specimen {i}",
            slug=f"mirror-specimen-{i}",
            sku=f"JY-SPEC-P{i}",
            purchase_mode="buy_now",
            base_price=Decimal("12000.00"),
            is_active=True
        )
        ProductImage.objects.create(product=p, image_url=f"https://img.example/primary_{i}.jpg", is_primary=True)
        ProductImage.objects.create(product=p, image_url=f"https://img.example/secondary_{i}.jpg", is_primary=False)

    # The product list should execute at most 4 queries:
    # 1. count() pagination query
    # 2. SELECT products JOIN category
    # 3. prefetch_related images
    # No extra queries per product row for primary_image or category.product_count!
    with django_assert_max_num_queries(5):
        res = api_client.get('/api/v1/products/')
        assert res.status_code == 200
        assert len(res.data['results']) == 10
