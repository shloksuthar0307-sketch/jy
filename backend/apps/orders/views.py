import secrets
from decimal import Decimal
from django.conf import settings
from django.utils import timezone
from django.db import transaction, IntegrityError
from rest_framework import generics, permissions, status
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Cart, CartItem, Order, OrderItem
from .serializers import (
    CartSerializer, OrderSerializer,
    CartItemAddSerializer, CartItemUpdateSerializer, CheckoutInitiateSerializer
)
from .pricing import calculate_totals, quantize_money
from apps.products.models import Product, ProductVariant
from apps.core.models import Address, AuditLog, User
from apps.core.views import get_client_ip
from apps.core.throttling import CartThrottle

def get_or_create_cart(request, create=True):
    if request.user.is_authenticated:
        if not create:
            return Cart.objects.filter(user=request.user).first()
        cart, _ = Cart.objects.get_or_create(user=request.user)
        return cart
    else:
        if not request.session.session_key:
            if not create:
                return None
            request.session.create()
        if not create:
            return Cart.objects.filter(session_key=request.session.session_key).first()
        try:
            cart, _ = Cart.objects.get_or_create(session_key=request.session.session_key)
        except IntegrityError:
            cart = Cart.objects.get(session_key=request.session.session_key)
        return cart

class CartView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [CartThrottle]

    def get(self, request):
        cart = get_or_create_cart(request, create=False)
        if not cart:
            return Response({
                'id': None,
                'items': [],
                'subtotal': '0.00',
                'tax_amount': '0.00',
                'shipping_amount': '0.00',
                'total_amount': '0.00'
            })
        serializer = CartSerializer(cart)
        return Response(serializer.data)

class CartItemAddView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [CartThrottle]

    def post(self, request):
        serializer = CartItemAddSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        product_id = serializer.validated_data['product_id']
        variant_id = serializer.validated_data.get('variant_id')
        quantity = serializer.validated_data.get('quantity', 1)

        try:
            product = Product.objects.get(id=product_id, is_active=True)
        except Product.DoesNotExist:
            return Response({'error': 'Product not found.'}, status=status.HTTP_404_NOT_FOUND)

        if product.purchase_mode == 'request_quote':
            return Response({
                'error': 'This product requires a custom architectural quotation and cannot be added directly to cart.'
            }, status=status.HTTP_400_BAD_REQUEST)

        if product.base_price is None or product.base_price <= Decimal('0.00'):
            return Response({
                'error': 'This product has no base price. Please request a custom quote.'
            }, status=status.HTTP_400_BAD_REQUEST)

        variant = None
        if variant_id:
            try:
                variant = ProductVariant.objects.get(id=variant_id, product=product)
            except ProductVariant.DoesNotExist:
                return Response({
                    'error': 'The selected variant does not belong to this product.'
                }, status=status.HTTP_400_BAD_REQUEST)

        adj = variant.price_adjustment if variant else Decimal('0.00')
        if quantize_money(product.base_price + adj) <= Decimal('0.00'):
            return Response({
                'error': 'This product variant has no valid price. Please request a custom quote.'
            }, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            cart = get_or_create_cart(request, create=True)
            if cart is None:
                return Response({'error': 'Unable to initialize cart.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
            Cart.objects.select_for_update().filter(id=cart.id).first()

            max_qty = getattr(product, 'max_order_quantity', 1000) or 1000
            existing_items = CartItem.objects.select_for_update().filter(cart=cart, product=product, variant=variant)
            item = existing_items.first()
            if item is None:
                current_line_items = CartItem.objects.filter(cart=cart).values('product', 'variant').distinct().count()
                if current_line_items >= 50:
                    return Response(
                        {'error': 'Cart line items limit reached. A cart cannot exceed 50 distinct items.'},
                        status=status.HTTP_400_BAD_REQUEST
                    )
                try:
                    with transaction.atomic():
                        CartItem.objects.create(
                            cart=cart, product=product, variant=variant, quantity=min(quantity, max_qty)
                        )
                except IntegrityError:
                    item = CartItem.objects.select_for_update().get(cart=cart, product=product, variant=variant)
                    item.quantity = min(item.quantity + quantity, max_qty)
                    item.save()
            else:
                if existing_items.count() > 1:
                    total_qty = sum(i.quantity for i in existing_items)
                    existing_items.exclude(id=item.id).delete()
                    item.quantity = min(total_qty + quantity, max_qty)
                else:
                    item.quantity = min(item.quantity + quantity, max_qty)
                item.save()

        return Response(CartSerializer(cart).data)

class CartItemUpdateDeleteView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [CartThrottle]

    def patch(self, request, pk):
        cart = get_or_create_cart(request, create=False)
        if not cart:
            return Response({'error': 'Cart not found.'}, status=status.HTTP_404_NOT_FOUND)

        try:
            item = CartItem.objects.get(id=pk, cart=cart)
        except CartItem.DoesNotExist:
            return Response({'error': 'Item not found in cart.'}, status=status.HTTP_404_NOT_FOUND)

        serializer = CartItemUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        qty = serializer.validated_data['quantity']

        if qty <= 0:
            item.delete()
        else:
            max_qty = getattr(item.product, 'max_order_quantity', 1000) or 1000
            item.quantity = min(qty, max_qty)
            item.save()

        return Response(CartSerializer(cart).data)

    def delete(self, request, pk):
        cart = get_or_create_cart(request, create=False)
        if cart:
            CartItem.objects.filter(id=pk, cart=cart).delete()
            return Response(CartSerializer(cart).data)
        return Response({'id': None, 'items': [], 'subtotal': '0.00', 'tax_amount': '0.00', 'shipping_amount': '0.00', 'total_amount': '0.00'})

class CartClearView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [CartThrottle]

    def post(self, request):
        cart = get_or_create_cart(request, create=False)
        if cart:
            cart.items.all().delete()
            return Response(CartSerializer(cart).data)
        return Response({'id': None, 'items': [], 'subtotal': '0.00', 'tax_amount': '0.00', 'shipping_amount': '0.00', 'total_amount': '0.00'})

class CheckoutValidationError(Exception):
    def __init__(self, message, status_code=status.HTTP_400_BAD_REQUEST):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class CheckoutInitiateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = CheckoutInitiateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        cart = get_or_create_cart(request, create=False)
        if not cart or not cart.items.exists():
            return Response({'error': 'Cart is empty.'}, status=status.HTTP_400_BAD_REQUEST)

        address_id = serializer.validated_data.get('shipping_address_id')
        try:
            addr = Address.objects.get(id=address_id, user=request.user)
            shipping_snapshot = {
                'full_name': addr.full_name,
                'phone': addr.phone,
                'street': f"{addr.street_line1} {addr.street_line2}".strip(),
                'city': addr.city,
                'state': addr.state,
                'postal_code': addr.postal_code,
                'country': addr.country
            }
        except Address.DoesNotExist:
            return Response(
                {'error': 'Selected shipping address not found or does not belong to your account.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if getattr(settings, 'REQUIRE_EMAIL_VERIFICATION', False) and not request.user.is_verified:
            return Response(
                {'error': 'Please verify your email address before placing an order.'},
                status=status.HTTP_403_FORBIDDEN
            )

        try:
            with transaction.atomic():
                # Lock User row before checking pending order cap to prevent concurrent bypass
                User.objects.select_for_update().get(id=request.user.id)
                pending_orders_count = Order.objects.filter(user=request.user, status='Pending').count()
                if pending_orders_count >= 3:
                    raise CheckoutValidationError(
                        'Maximum open pending orders limit reached (max 3). Please complete or cancel existing pending orders before placing a new one.',
                        status_code=status.HTTP_400_BAD_REQUEST
                    )

                cart_items = list(
                    cart.items.select_for_update(of=('self',))
                    .select_related('product', 'variant')
                    .order_by('product_id', 'variant_id')
                )
                if not cart_items:
                    raise CheckoutValidationError('Cart is empty.', status_code=status.HTTP_400_BAD_REQUEST)

                cart_items.sort(key=lambda item: (str(item.product_id), str(item.variant_id or '')))

                # Phase 1: Validate all items, lock records, verify price and stock availability
                item_validations = []
                for item in cart_items:
                    product = Product.objects.select_for_update().filter(id=item.product_id).first()
                    if not product or not product.is_active:
                        raise CheckoutValidationError(
                            f"Product '{item.product.title if item.product else 'item'}' is no longer active.",
                            status_code=status.HTTP_400_BAD_REQUEST
                        )

                    if product.base_price is None or product.base_price <= Decimal('0.00'):
                        raise CheckoutValidationError(
                            f"Product '{product.title}' has no valid price. Please request a quote.",
                            status_code=status.HTTP_400_BAD_REQUEST
                        )

                    variant = None
                    if product.track_inventory:
                        if item.variant:
                            variant = ProductVariant.objects.select_for_update().filter(id=item.variant_id).first()
                            if not variant or variant.stock_quantity < item.quantity:
                                raise CheckoutValidationError(
                                    f"Insufficient stock for '{product.title} - {item.variant.variant_name}'.",
                                    status_code=status.HTTP_409_CONFLICT
                                )
                        else:
                            if product.stock_quantity < item.quantity:
                                raise CheckoutValidationError(
                                    f"Insufficient stock for '{product.title}'.",
                                    status_code=status.HTTP_409_CONFLICT
                                )

                    adj = item.variant.price_adjustment if item.variant else Decimal('0.00')
                    unit_price = quantize_money(product.base_price + adj)
                    if unit_price <= Decimal('0.00'):
                        raise CheckoutValidationError(
                            f"Product '{product.title}' has an invalid price. Please request a quote.",
                            status_code=status.HTTP_400_BAD_REQUEST
                        )
                    item_validations.append((item, product, variant, unit_price))

                # Phase 2: All items are in stock and valid; now decrement stock
                for item, product, variant, unit_price in item_validations:
                    if product.track_inventory:
                        if variant:
                            variant.stock_quantity -= item.quantity
                            variant.save(update_fields=['stock_quantity'])
                        else:
                            product.stock_quantity -= item.quantity
                            product.save(update_fields=['stock_quantity'])

                    item.unit_price_snapshot = unit_price
                    item.save(update_fields=['unit_price_snapshot'])

                totals = calculate_totals(cart_items)

                # Collision-safe order number with retry loop (max 5 attempts)
                order = None
                year = timezone.now().year
                for attempt in range(5):
                    random_suffix = secrets.token_hex(3).upper()
                    order_number = f"JY-ORD-{year}-{random_suffix}"
                    try:
                        with transaction.atomic():
                            order = Order.objects.create(
                                order_number=order_number,
                                user=request.user,
                                status='Pending',
                                subtotal=totals['subtotal'],
                                tax_amount=totals['tax_amount'],
                                shipping_amount=totals['shipping_amount'],
                                total_amount=totals['total_amount'],
                                payment_status='Pending',
                                shipping_address_snapshot=shipping_snapshot,
                                billing_address_snapshot=shipping_snapshot
                            )
                        break
                    except IntegrityError:
                        if attempt == 4:
                            raise

                if order is None:
                    raise RuntimeError('Failed to allocate unique order number.')

                for item in cart_items:
                    OrderItem.objects.create(
                        order=order,
                        product=item.product,
                        title_snapshot=item.product.title,
                        sku_snapshot=item.variant.sku if item.variant else item.product.sku,
                        quantity=item.quantity,
                        unit_price=item.unit_price_snapshot,
                        total_price=item.total_price
                    )

                # Clear cart upon checkout initiation
                cart.items.all().delete()

        except CheckoutValidationError as e:
            return Response({'error': e.message}, status=e.status_code)

        return Response({
            'order_number': order.order_number,
            'order_id': str(order.id),
            'total_amount': str(order.total_amount),
            'subtotal': str(order.subtotal),
            'tax_amount': str(order.tax_amount),
            'shipping_amount': str(order.shipping_amount),
        }, status=status.HTTP_201_CREATED)

from apps.core.permissions import IsStaffOrAdminRole, IsSupportOrHigher, IsAdminReadOnlyOrWriteRole
from apps.core.throttling import CartThrottle

class OrderListView(generics.ListAPIView):
    serializer_class = OrderSerializer
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [CartThrottle]

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).prefetch_related('items')

class OrderDetailView(generics.RetrieveAPIView):
    serializer_class = OrderSerializer
    lookup_field = 'order_number'
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [CartThrottle]

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).prefetch_related('items')

class AdminOrderListView(generics.ListAPIView):
    serializer_class = OrderSerializer
    permission_classes = [IsAdminReadOnlyOrWriteRole]

    def get_queryset(self):
        qs = Order.objects.all().prefetch_related('items')
        stat = self.request.query_params.get('status') if isinstance(self.request, Request) else self.request.GET.get('status')
        if stat:
            qs = qs.filter(status=stat)
        return qs

class AdminOrderStatusUpdateView(APIView):
    permission_classes = [IsSupportOrHigher]

    @transaction.atomic
    def patch(self, request, pk):
        from django.core.exceptions import ValidationError
        try:
            order = Order.objects.select_for_update().get(id=pk)
        except Order.DoesNotExist:
            return Response({'error': 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)

        new_status = request.data.get('status')
        valid_statuses = [s[0] for s in Order.ORDER_STATUS]
        if new_status not in valid_statuses:
            return Response({'error': f'Invalid status. Allowed: {valid_statuses}'}, status=status.HTTP_400_BAD_REQUEST)

        if new_status in ['Cancelled', 'Refunded'] and getattr(request.user, 'role', '') not in ('ADMIN', 'SUPER_ADMIN') and not getattr(request.user, 'is_superuser', False):
            return Response(
                {'error': 'Only administrators can cancel or refund orders.'},
                status=status.HTTP_403_FORBIDDEN
            )

        if new_status == 'Confirmed':
            has_paid = (order.payment_status == 'Paid')
            has_cod = hasattr(order, 'payment') and order.payment.provider == 'COD'
            if not (has_paid or has_cod):
                return Response(
                    {'error': "Cannot move order to Confirmed unless payment_status is 'Paid' or provider is 'COD'."},
                    status=status.HTTP_400_BAD_REQUEST
                )

        try:
            old_status = order.status
            order.transition_to(new_status)
            if new_status == 'Refunded':
                if hasattr(order, 'payment'):
                    order.payment.status = 'REFUNDED'
                    order.payment.save()
                order.payment_status = 'Refunded'

            order.save()

            AuditLog.objects.create(
                user=request.user,
                action=f'ORDER_STATUS_{new_status.upper()}',
                model_name='Order',
                object_id=str(order.id),
                ip_address=get_client_ip(request) or None,
                changes_json={
                    'order_number': order.order_number,
                    'old_status': old_status,
                    'new_status': new_status
                }
            )
        except ValidationError as e:
            msg = e.messages[0] if hasattr(e, 'messages') else (e.message if hasattr(e, 'message') else str(e))
            return Response({'error': msg}, status=status.HTTP_400_BAD_REQUEST)

        return Response({'message': f'Order status updated to {new_status}', 'order': OrderSerializer(order).data})

class CustomerOrderCancelView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [CartThrottle]

    @transaction.atomic
    def post(self, request, order_number):
        from django.core.exceptions import ValidationError
        try:
            order = Order.objects.select_for_update().get(order_number=order_number, user=request.user)
        except Order.DoesNotExist:
            return Response({'error': 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)

        if order.status != 'Pending':
            return Response(
                {'error': f'Only pending orders can be cancelled by the customer. Current status: {order.status}'},
                status=status.HTTP_409_CONFLICT
            )

        from apps.payments.models import Payment
        payment = Payment.objects.filter(order=order).first()
        if payment and payment.status in ('OBSERVED_SUCCESS', 'PENDING_VERIFICATION', 'SUCCESS'):
            return Response(
                {'error': f"Cannot cancel order while payment is in status '{payment.status}'."},
                status=status.HTTP_409_CONFLICT
            )

        try:
            order.transition_to('Cancelled')
            order.save()
        except ValidationError as e:
            msg = e.messages[0] if hasattr(e, 'messages') else str(e)
            return Response({'error': msg}, status=status.HTTP_400_BAD_REQUEST)

        return Response({
            'message': 'Order has been cancelled successfully and reserved inventory restored.',
            'order_number': order.order_number,
            'status': order.status
        })

class AdminMarkCODPaidView(APIView):
    permission_classes = [IsSupportOrHigher]

    @transaction.atomic
    def post(self, request, pk):
        try:
            order = Order.objects.select_for_update().get(id=pk)
        except Order.DoesNotExist:
            return Response({'error': 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)

        if not hasattr(order, 'payment') or order.payment.provider != 'COD':
            return Response({'error': 'Order is not a Cash on Delivery order.'}, status=status.HTTP_400_BAD_REQUEST)

        if order.status in ('Cancelled', 'Returned', 'Refunded'):
            return Response(
                {'error': f"Cannot mark COD order as paid when order status is '{order.status}'."},
                status=status.HTTP_409_CONFLICT
            )

        if order.payment_status == 'Paid':
            return Response({'message': 'Order is already marked as paid.', 'order_number': order.order_number})

        prev_payment_status = order.payment_status
        order.payment_status = 'Paid'
        order.payment.status = 'SUCCESS'
        order.payment.save()
        order.save()

        AuditLog.objects.create(
            user=request.user,
            action='ORDER_COD_MARKED_PAID',
            model_name='Order',
            object_id=str(order.id),
            ip_address=get_client_ip(request) or None,
            changes_json={
                'order_number': order.order_number,
                'old_payment_status': prev_payment_status,
                'new_payment_status': 'Paid',
            }
        )

        return Response({
            'message': 'Cash on Delivery payment recorded successfully.',
            'order_number': order.order_number,
            'payment_status': order.payment_status
        })
