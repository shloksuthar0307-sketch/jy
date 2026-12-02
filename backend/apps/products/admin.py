from django.contrib import admin
from .models import Category, Product, ProductImage, ProductSpecification, ProductVariant

class ProductImageInline(admin.TabularInline):
    model = ProductImage
    extra = 1

class ProductSpecificationInline(admin.TabularInline):
    model = ProductSpecification
    extra = 1

class ProductVariantInline(admin.TabularInline):
    model = ProductVariant
    extra = 1

@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug', 'display_order', 'is_active')
    prepopulated_fields = {'slug': ('name',)}

@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ('title', 'category', 'sku', 'purchase_mode', 'base_price', 'stock_quantity', 'is_active')
    list_filter = ('category', 'purchase_mode', 'is_active', 'is_featured')
    search_fields = ('title', 'sku')
    prepopulated_fields = {'slug': ('title',)}
    inlines = [ProductImageInline, ProductSpecificationInline, ProductVariantInline]
