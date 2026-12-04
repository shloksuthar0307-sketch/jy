import uuid
from decimal import Decimal
from django.db import models
from django.conf import settings
from apps.products.models import Product, ProductVariant

class Cart(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, null=True, blank=True, related_name='cart')
    session_key = models.CharField(max_length=100, null=True, blank=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['session_key'],
                name='unique_guest_cart_session_key',
                condition=models.Q(session_key__isnull=False)
            )
        ]

    def __str__(self):
        return f"Cart {self.id} (User: {self.user})"

class CartItem(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    cart = models.ForeignKey(Cart, on_delete=models.CASCADE, related_name='items')
    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    variant = models.ForeignKey(ProductVariant, on_delete=models.SET_NULL, null=True, blank=True)
    quantity = models.PositiveIntegerField(default=1)
    unit_price_snapshot = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['cart', 'product', 'variant'],
                name='unique_cart_product_variant'
            ),
            models.UniqueConstraint(
                fields=['cart', 'product'],
                condition=models.Q(variant__isnull=True),
                name='unique_cart_product_null_variant'
            ),
        ]

    def save(self, *args, **kwargs):
        from django.core.exceptions import ValidationError
        from apps.orders.pricing import quantize_money
        if self.product.base_price is None or self.product.base_price <= 0:
            raise ValidationError("This product requires a custom quote and does not have a direct purchase price.")
        if self.variant:
            if self.variant.product_id != self.product_id:
                raise ValidationError("The selected variant does not belong to this product.")
            unit_price = quantize_money(self.product.base_price + self.variant.price_adjustment)
        else:
            unit_price = quantize_money(self.product.base_price)
        if unit_price <= Decimal('0.00'):
            raise ValidationError("Item unit price must be greater than zero.")
        self.unit_price_snapshot = unit_price
        super().save(*args, **kwargs)

    @property
    def total_price(self):
        from apps.orders.pricing import quantize_money
        return quantize_money(self.unit_price_snapshot * self.quantity)

class Order(models.Model):
    ORDER_STATUS = (
        ('Pending', 'Order Received (Pending Payment)'),
        ('Confirmed', 'Payment Confirmed / Order Accepted'),
        ('Processing', 'Fabrication / Processing in Workshop'),
        ('Ready for Dispatch', 'Quality Inspected & Packed'),
        ('Shipped', 'Handed to Logistics Partner'),
        ('Out for Delivery', 'Out for Delivery'),
        ('Delivered', 'Delivered & Completed'),
        ('Cancelled', 'Cancelled'),
        ('Returned', 'Returned to Facility'),
        ('Refunded', 'Payment Refunded'),
    )
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order_number = models.CharField(max_length=50, unique=True, db_index=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='orders')
    status = models.CharField(max_length=30, choices=ORDER_STATUS, default='Pending', db_index=True)
    subtotal = models.DecimalField(max_digits=12, decimal_places=2)
    tax_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    shipping_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    total_amount = models.DecimalField(max_digits=12, decimal_places=2)
    payment_status = models.CharField(max_length=30, default='Pending')
    shipping_address_snapshot = models.JSONField(default=dict)
    billing_address_snapshot = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    ALLOWED_TRANSITIONS = {
        'Pending': {'Confirmed', 'Cancelled'},
        'Confirmed': {'Processing', 'Cancelled', 'Refunded'},
        'Processing': {'Ready for Dispatch', 'Refunded'},
        'Ready for Dispatch': {'Shipped', 'Refunded'},
        'Shipped': {'Out for Delivery', 'Refunded'},
        'Out for Delivery': {'Delivered', 'Refunded'},
        'Delivered': {'Returned', 'Refunded'},
        'Returned': {'Refunded'},
        'Cancelled': set(),
        'Refunded': set(),
    }

    def transition_to(self, new_status):
        from django.core.exceptions import ValidationError
        valid_next = self.ALLOWED_TRANSITIONS.get(self.status, set())
        if new_status not in valid_next:
            raise ValidationError(
                f"Cannot transition order from '{self.status}' to '{new_status}'. Allowed transitions: {sorted(list(valid_next))}"
            )
        if new_status == 'Cancelled' and self.status != 'Cancelled':
            self.restore_stock()
        self.status = new_status

    def restore_stock(self):
        from django.db.models import F
        from apps.products.models import Product, ProductVariant
        for item in self.items.select_related('product').all():
            if item.product and item.product.track_inventory:
                variant = item.product.variants.filter(sku=item.sku_snapshot).first()
                if variant:
                    ProductVariant.objects.filter(id=variant.id).update(
                        stock_quantity=F('stock_quantity') + item.quantity
                    )
                else:
                    Product.objects.filter(id=item.product_id).update(
                        stock_quantity=F('stock_quantity') + item.quantity
                    )

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.order_number} ({self.status}) - ₹{self.total_amount}"

class OrderItem(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    product = models.ForeignKey(Product, on_delete=models.SET_NULL, null=True, blank=True)
    title_snapshot = models.CharField(max_length=255)
    sku_snapshot = models.CharField(max_length=100)
    quantity = models.PositiveIntegerField(default=1)
    unit_price = models.DecimalField(max_digits=12, decimal_places=2)
    total_price = models.DecimalField(max_digits=12, decimal_places=2)

    def __str__(self):
        return f"{self.title_snapshot} x {self.quantity}"
