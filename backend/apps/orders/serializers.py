from decimal import Decimal
from rest_framework import serializers
from .models import Cart, CartItem, Order, OrderItem
from .pricing import calculate_totals
from apps.products.serializers import ProductListSerializer, ProductVariantSerializer

class CartItemSerializer(serializers.ModelSerializer):
    product = ProductListSerializer(read_only=True)
    variant = ProductVariantSerializer(read_only=True)
    total_price = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = CartItem
        fields = ['id', 'product', 'variant', 'quantity', 'unit_price_snapshot', 'total_price']

class CartSerializer(serializers.ModelSerializer):
    items = CartItemSerializer(many=True, read_only=True)
    subtotal = serializers.SerializerMethodField()
    tax_amount = serializers.SerializerMethodField()
    shipping_amount = serializers.SerializerMethodField()
    total_amount = serializers.SerializerMethodField()

    class Meta:
        model = Cart
        fields = ['id', 'items', 'subtotal', 'tax_amount', 'shipping_amount', 'total_amount']

    def _get_totals(self, obj):
        if not hasattr(obj, '_cached_totals'):
            obj._cached_totals = calculate_totals(obj.items.all())
        return obj._cached_totals

    def get_subtotal(self, obj):
        return str(self._get_totals(obj)['subtotal'])

    def get_tax_amount(self, obj):
        return str(self._get_totals(obj)['tax_amount'])

    def get_shipping_amount(self, obj):
        return str(self._get_totals(obj)['shipping_amount'])

    def get_total_amount(self, obj):
        return str(self._get_totals(obj)['total_amount'])

class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = ['id', 'title_snapshot', 'sku_snapshot', 'quantity', 'unit_price', 'total_price']

class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = [
            'id', 'order_number', 'status', 'subtotal', 'tax_amount',
            'shipping_amount', 'total_amount', 'payment_status',
            'shipping_address_snapshot', 'billing_address_snapshot',
            'created_at', 'items'
        ]

class CartItemAddSerializer(serializers.Serializer):
    product_id = serializers.UUIDField()
    variant_id = serializers.UUIDField(required=False, allow_null=True)
    quantity = serializers.IntegerField(min_value=1, max_value=1000, default=1)

class CartItemUpdateSerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=0, max_value=1000)

class CheckoutInitiateSerializer(serializers.Serializer):
    shipping_address_id = serializers.UUIDField(required=True)
