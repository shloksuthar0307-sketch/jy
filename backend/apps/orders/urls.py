from django.urls import path
from .views import (
    CartView, CartItemAddView, CartItemUpdateDeleteView, CartClearView,
    CheckoutInitiateView, OrderListView, OrderDetailView,
    AdminOrderListView, AdminOrderStatusUpdateView,
    CustomerOrderCancelView, AdminMarkCODPaidView
)

urlpatterns = [
    path('cart/', CartView.as_view(), name='cart_view'),
    path('cart/items/', CartItemAddView.as_view(), name='cart_item_add'),
    path('cart/items/<uuid:pk>/', CartItemUpdateDeleteView.as_view(), name='cart_item_update_delete'),
    path('cart/clear/', CartClearView.as_view(), name='cart_clear'),
    path('orders/checkout/', CheckoutInitiateView.as_view(), name='checkout_initiate'),
    path('orders/', OrderListView.as_view(), name='order_list'),
    path('orders/<str:order_number>/cancel/', CustomerOrderCancelView.as_view(), name='customer_order_cancel'),
    path('orders/<str:order_number>/', OrderDetailView.as_view(), name='order_detail'),
    path('admin/orders/', AdminOrderListView.as_view(), name='admin_orders'),
    path('admin/orders/<uuid:pk>/status/', AdminOrderStatusUpdateView.as_view(), name='admin_order_status_update'),
    path('admin/orders/<uuid:pk>/mark-cod-paid/', AdminMarkCODPaidView.as_view(), name='admin_mark_cod_paid'),
]
