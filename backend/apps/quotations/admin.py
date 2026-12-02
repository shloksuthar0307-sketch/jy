from django.contrib import admin
from .models import QuoteRequest, QuoteAttachment, Quotation, QuotationItem

class QuoteAttachmentInline(admin.TabularInline):
    model = QuoteAttachment
    extra = 0

class QuotationItemInline(admin.TabularInline):
    model = QuotationItem
    extra = 1

@admin.register(QuoteRequest)
class QuoteRequestAdmin(admin.ModelAdmin):
    list_display = ('quote_number', 'customer_name', 'customer_email', 'category', 'status', 'created_at')
    list_filter = ('status', 'category')
    search_fields = ('quote_number', 'customer_name', 'customer_email')
    inlines = [QuoteAttachmentInline]

@admin.register(Quotation)
class QuotationAdmin(admin.ModelAdmin):
    list_display = ('quotation_number', 'quote_request', 'subtotal', 'total_amount', 'created_at')
    inlines = [QuotationItemInline]
