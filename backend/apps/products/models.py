import uuid
from django.db import models

class Category(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=150, unique=True)
    slug = models.SlugField(max_length=150, unique=True, db_index=True)
    description = models.TextField(blank=True)
    image = models.ImageField(upload_to='categories/', null=True, blank=True)
    image_url = models.CharField(max_length=500, blank=True)
    display_order = models.IntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        verbose_name_plural = 'Categories'
        ordering = ['display_order', 'name']

    def __str__(self):
        return self.name

class Product(models.Model):
    PURCHASE_MODES = (
        ('buy_now', 'Direct Purchase (Buy Now)'),
        ('request_quote', 'Custom Project Enquiry (Request Quote)'),
        ('hybrid', 'Standard Purchase or Custom Specification (Hybrid)'),
    )
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name='products')
    title = models.CharField(max_length=255, db_index=True)
    slug = models.SlugField(max_length=255, unique=True, db_index=True)
    sku = models.CharField(max_length=100, unique=True, db_index=True)
    short_description = models.CharField(max_length=500, blank=True)
    description = models.TextField()
    purchase_mode = models.CharField(max_length=20, choices=PURCHASE_MODES, default='buy_now', db_index=True)
    base_price = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    is_customizable = models.BooleanField(default=True)
    track_inventory = models.BooleanField(default=True)
    stock_quantity = models.IntegerField(default=10)
    max_order_quantity = models.PositiveIntegerField(default=1000, help_text="Maximum allowed quantity per order line item")
    is_active = models.BooleanField(default=True, db_index=True)
    is_featured = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.title} [{self.sku}] ({self.purchase_mode})"

    @property
    def primary_image(self):
        all_imgs = list(self.images.all())
        for img in all_imgs:
            if img.is_primary:
                return img.image_url or (img.image.url if img.image else '')
        if all_imgs:
            return all_imgs[0].image_url or (all_imgs[0].image.url if all_imgs[0].image else '')
        return ''

class ProductImage(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='images')
    image = models.ImageField(upload_to='products/', null=True, blank=True)
    image_url = models.CharField(max_length=500, blank=True)
    alt_text = models.CharField(max_length=255, blank=True)
    is_primary = models.BooleanField(default=False)
    display_order = models.IntegerField(default=0)

    class Meta:
        ordering = ['display_order']

class ProductSpecification(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='specifications')
    key = models.CharField(max_length=100)
    value = models.CharField(max_length=255)
    unit = models.CharField(max_length=50, blank=True)
    display_order = models.IntegerField(default=0)

    class Meta:
        ordering = ['display_order']

class ProductVariant(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='variants')
    variant_name = models.CharField(max_length=150)
    sku = models.CharField(max_length=100, unique=True)
    price_adjustment = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    stock_quantity = models.IntegerField(default=5)
    attributes_json = models.JSONField(default=dict, blank=True)

    def __str__(self):
        return f"{self.product.title} - {self.variant_name}"
