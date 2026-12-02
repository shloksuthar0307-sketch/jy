from decimal import Decimal, InvalidOperation
from rest_framework import generics, permissions, filters
from rest_framework.exceptions import ValidationError
from django_filters.rest_framework import DjangoFilterBackend
from django.db.models import Count, Q
from .models import Category, Product
from .serializers import CategorySerializer, ProductListSerializer, ProductDetailSerializer
from .filters import ProductFilter

class CategoryListView(generics.ListAPIView):
    queryset = Category.objects.filter(is_active=True).annotate(
        annotated_product_count=Count('products', filter=Q(products__is_active=True))
    )
    serializer_class = CategorySerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None

class CategoryDetailView(generics.RetrieveAPIView):
    queryset = Category.objects.filter(is_active=True).annotate(
        annotated_product_count=Count('products', filter=Q(products__is_active=True))
    )
    serializer_class = CategorySerializer
    lookup_field = 'slug'
    permission_classes = [permissions.AllowAny]

class ProductListView(generics.ListAPIView):
    serializer_class = ProductListSerializer
    permission_classes = [permissions.AllowAny]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_class = ProductFilter
    search_fields = ['title', 'description', 'sku', 'category__name']
    ordering_fields = ['base_price', 'created_at', 'title']
    ordering = ['-created_at']

    def get_queryset(self):
        for param in ('min_price', 'max_price'):
            val = self.request.query_params.get(param)
            if val is not None:
                try:
                    d = Decimal(val)
                    if d < 0:
                        raise ValidationError({param: 'Must be greater than or equal to 0.'})
                except (InvalidOperation, ValueError):
                    raise ValidationError({param: 'Must be a valid decimal number.'})
        return Product.objects.filter(is_active=True).select_related('category').prefetch_related('images')

class ProductDetailView(generics.RetrieveAPIView):
    queryset = Product.objects.filter(is_active=True).select_related('category').prefetch_related(
        'images', 'specifications', 'variants'
    )
    serializer_class = ProductDetailSerializer
    lookup_field = 'slug'
    permission_classes = [permissions.AllowAny]

class FeaturedProductsView(generics.ListAPIView):
    queryset = Product.objects.filter(is_active=True, is_featured=True).select_related('category').prefetch_related('images')[:8]
    serializer_class = ProductListSerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None
