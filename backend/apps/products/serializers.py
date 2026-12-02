from decimal import Decimal
from rest_framework import serializers
from .models import Category, Product, ProductImage, ProductSpecification, ProductVariant
from apps.orders.pricing import quantize_money

class ProductImageSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = ProductImage
        fields = ['id', 'url', 'alt_text', 'is_primary', 'display_order']

    def get_url(self, obj):
        return obj.image_url or (obj.image.url if obj.image else '')

class ProductSpecificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductSpecification
        fields = ['id', 'key', 'value', 'unit', 'display_order']

class ProductVariantSerializer(serializers.ModelSerializer):
    final_price = serializers.SerializerMethodField()
    in_stock = serializers.SerializerMethodField()

    class Meta:
        model = ProductVariant
        fields = ['id', 'variant_name', 'sku', 'price_adjustment', 'in_stock', 'attributes_json', 'final_price']

    def get_final_price(self, obj):
        if obj.product.base_price is not None:
            return quantize_money(obj.product.base_price + obj.price_adjustment)
        return None

    def get_in_stock(self, obj):
        return obj.stock_quantity > 0

class CategorySerializer(serializers.ModelSerializer):
    product_count = serializers.SerializerMethodField()
    image = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ['id', 'name', 'slug', 'description', 'image', 'display_order', 'is_active', 'product_count']

    def get_product_count(self, obj):
        return getattr(obj, 'annotated_product_count', 0)

    def get_image(self, obj):
        return obj.image_url or (obj.image.url if obj.image else '')

class ProductListSerializer(serializers.ModelSerializer):
    category = CategorySerializer(read_only=True)
    primary_image = serializers.ReadOnlyField()
    in_stock = serializers.SerializerMethodField()
    low_stock = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            'id', 'title', 'slug', 'sku', 'short_description',
            'purchase_mode', 'base_price', 'is_customizable',
            'in_stock', 'low_stock', 'is_featured', 'category', 'primary_image'
        ]

    def get_in_stock(self, obj):
        return obj.stock_quantity > 0

    def get_low_stock(self, obj):
        return obj.track_inventory and (0 < obj.stock_quantity <= 5)

class ProductDetailSerializer(serializers.ModelSerializer):
    category = CategorySerializer(read_only=True)
    images = ProductImageSerializer(many=True, read_only=True)
    specifications = ProductSpecificationSerializer(many=True, read_only=True)
    variants = ProductVariantSerializer(many=True, read_only=True)
    primary_image = serializers.ReadOnlyField()
    in_stock = serializers.SerializerMethodField()
    low_stock = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            'id', 'title', 'slug', 'sku', 'short_description', 'description',
            'purchase_mode', 'base_price', 'is_customizable', 'track_inventory',
            'in_stock', 'low_stock', 'is_active', 'is_featured', 'category',
            'images', 'specifications', 'variants', 'primary_image', 'created_at'
        ]

    def get_in_stock(self, obj):
        return obj.stock_quantity > 0

    def get_low_stock(self, obj):
        return obj.track_inventory and (0 < obj.stock_quantity <= 5)
