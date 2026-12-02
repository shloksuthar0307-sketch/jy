from decimal import Decimal
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from apps.core.models import User, Address
from apps.products.models import Category, Product
from apps.quotations.models import QuoteRequest, Quotation, QuotationItem
from apps.orders.models import Cart, CartItem, Order, OrderItem
from apps.payments.models import Payment

class JyotiEcommerceTests(APITestCase):
    def setUp(self):
        # 1. Create standard customer user
        self.customer = User.objects.create_user(
            email="arjun.mehta@example.com",
            password="SecureCustomerPass2026!",
            first_name="Arjun",
            last_name="Mehta",
            phone="+919876543210"
        )

        # 2. Create staff / admin user
        self.admin_user = User.objects.create_superuser(
            email="director@jyotiengineering.example",
            password="DirectorSecurePass2026!",
            first_name="Jyoti",
            last_name="Director"
        )

        # 3. Create test categories
        self.cat_led = Category.objects.create(
            name="LED Mirrors",
            slug="led-mirrors",
            description="Smart illuminated mirrors",
            display_order=1
        )
        self.cat_cnc = Category.objects.create(
            name="CNC Partition Walls",
            slug="cnc-partition-walls",
            description="Architectural precision screens",
            display_order=2
        )

        # 4. Create products with buy_now, request_quote, and hybrid purchase modes
        self.prod_buy_now = Product.objects.create(
            category=self.cat_led,
            title="Halo Minimalist Smart Mirror",
            slug="halo-minimalist-smart-mirror",
            sku="JY-LED-002",
            purchase_mode="buy_now",
            base_price=Decimal("18200.00"),
            stock_quantity=20,
            is_active=True
        )

        self.prod_quote_only = Product.objects.create(
            category=self.cat_cnc,
            title="Jali Parametric Screen",
            slug="jali-parametric-screen",
            sku="JY-CNC-001",
            purchase_mode="request_quote",
            base_price=None,
            stock_quantity=0,
            is_active=True
        )

        self.prod_hybrid = Product.objects.create(
            category=self.cat_led,
            title="Aura Grand Vanity Mirror",
            slug="aura-grand-vanity-mirror",
            sku="JY-LED-001",
            purchase_mode="hybrid",
            base_price=Decimal("24500.00"),
            stock_quantity=10,
            is_active=True
        )

    def test_01_health_check(self):
        res = self.client.get('/api/v1/health/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['status'], 'healthy')
        self.assertNotIn('database', res.data)

        self.client.force_authenticate(user=self.admin_user)
        res_staff = self.client.get('/api/v1/health/')
        self.assertEqual(res_staff.data['database'], 'connected')
        self.client.logout()

    def test_02_customer_registration_and_login(self):
        # Register new customer
        reg_payload = {
            'email': 'priya.sharma@example.com',
            'password': 'PriyaPassword2026!',
            'first_name': 'Priya',
            'last_name': 'Sharma',
            'phone': '+919812345678'
        }
        reg_res = self.client.post('/api/v1/auth/register/', reg_payload)
        self.assertEqual(reg_res.status_code, status.HTTP_201_CREATED)
        self.assertIn('tokens', reg_res.data)
        self.assertIn('access', reg_res.data['tokens'])

        # Login
        login_res = self.client.post('/api/v1/auth/login/', {
            'email': 'priya.sharma@example.com',
            'password': 'PriyaPassword2026!'
        })
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        self.assertIn('access', login_res.data['tokens'])

    def test_03_catalog_browsing_and_purchase_mode_filtering(self):
        # Categories listing
        cat_res = self.client.get('/api/v1/categories/')
        self.assertEqual(cat_res.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(cat_res.data), 2)

        # Filter by purchase_mode=request_quote
        quote_filter_res = self.client.get('/api/v1/products/?purchase_mode=request_quote')
        self.assertEqual(quote_filter_res.status_code, status.HTTP_200_OK)
        for item in quote_filter_res.data['results']:
            self.assertEqual(item['purchase_mode'], 'request_quote')

        # Filter by purchase_mode=buy_now
        buy_filter_res = self.client.get('/api/v1/products/?purchase_mode=buy_now')
        self.assertEqual(buy_filter_res.status_code, status.HTTP_200_OK)
        for item in buy_filter_res.data['results']:
            self.assertEqual(item['purchase_mode'], 'buy_now')

    def test_04_quote_only_product_blocked_from_cart(self):
        self.client.force_authenticate(user=self.customer)
        res = self.client.post('/api/v1/cart/items/', {
            'product_id': str(self.prod_quote_only.id),
            'quantity': 1
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('requires a custom architectural quotation', res.data['error'])

    def test_05_cart_lifecycle_and_backend_tax_authority(self):
        self.client.force_authenticate(user=self.customer)

        # Add 2 buy_now items
        add_res = self.client.post('/api/v1/cart/items/', {
            'product_id': str(self.prod_buy_now.id),
            'quantity': 2
        })
        self.assertEqual(add_res.status_code, status.HTTP_200_OK)

        # Expected subtotal = 18200 * 2 = 36400
        expected_subtotal = 36400.00
        expected_tax = round(expected_subtotal * 0.18, 2)
        expected_shipping = 0.0 # Orders > 15,000 get free shipping

        self.assertEqual(float(add_res.data['subtotal']), expected_subtotal)
        self.assertEqual(float(add_res.data['tax_amount']), expected_tax)
        self.assertEqual(float(add_res.data['shipping_amount']), expected_shipping)
        self.assertEqual(float(add_res.data['total_amount']), expected_subtotal + expected_tax + expected_shipping)

    def test_06_checkout_creates_order_and_clears_cart(self):
        self.client.force_authenticate(user=self.customer)

        # Add item to cart
        self.client.post('/api/v1/cart/items/', {
            'product_id': str(self.prod_buy_now.id),
            'quantity': 1
        })

        addr = Address.objects.create(
            user=self.customer,
            full_name="Arjun Mehta",
            phone="+919876543210",
            street_line1="102, Shivalik High Street",
            city="Ahmedabad",
            state="Gujarat",
            postal_code="380015"
        )

        checkout_res = self.client.post('/api/v1/orders/checkout/', {
            'shipping_address_id': str(addr.id)
        })
        self.assertEqual(checkout_res.status_code, status.HTTP_201_CREATED)
        self.assertIn('order_number', checkout_res.data)
        self.assertTrue(checkout_res.data['order_number'].startswith('JY-ORD-'))

        # Cart should now be empty
        cart_res = self.client.get('/api/v1/cart/')
        self.assertEqual(len(cart_res.data['items']), 0)

    def test_07_payment_verification_and_cod(self):
        self.client.force_authenticate(user=self.customer)

        order = Order.objects.create(
            order_number="JY-ORD-TEST-001",
            user=self.customer,
            status="Pending",
            subtotal=Decimal("18200.00"),
            tax_amount=Decimal("3276.00"),
            shipping_amount=Decimal("0.00"),
            total_amount=Decimal("21476.00")
        )

        # Confirm via COD
        cod_res = self.client.post('/api/v1/payments/cod/confirm/', {
            'order_number': order.order_number
        })
        self.assertEqual(cod_res.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        self.assertEqual(order.status, 'Confirmed')
        self.assertEqual(order.payment_status, 'COD Pending')

    def test_08_custom_quotation_workflow_and_conversion_to_order(self):
        # 1. Customer submits quote request
        self.client.force_authenticate(user=self.customer)
        quote_payload = {
            'customer_name': 'Arjun Mehta',
            'customer_email': 'arjun.mehta@example.com',
            'customer_phone': '+919876543210',
            'category_id': str(self.cat_cnc.id),
            'dimensions_text': '3200mm H x 1800mm W',
            'material_preference': 'PVD Titanium Brass Coated Aluminum',
            'installation_required': 'true',
            'project_location': 'Bopal, Ahmedabad, Gujarat',
            'additional_notes': 'Luxury duplex stairwell divider.'
        }
        submit_res = self.client.post('/api/v1/quotes/', quote_payload, format='multipart')
        self.assertEqual(submit_res.status_code, status.HTTP_201_CREATED)
        quote_id = submit_res.data['id']
        quote_number = submit_res.data['quote_number']
        self.assertTrue(quote_number.startswith('JY-QR-'))

        # 2. Admin prepares formal quotation
        self.client.force_authenticate(user=self.admin_user)
        prep_payload = {
            'items': [
                {'description': 'Laser-cut PVD Brass Partition Screen 3200x1800mm', 'quantity': 1, 'unit_price': 65000.00},
                {'description': 'Ceiling tension mounting brackets & hardware', 'quantity': 1, 'unit_price': 4500.00}
            ],
            'admin_notes': 'Includes turnkey site installation in Ahmedabad.',
            'tax_rate': 0.18,
            'shipping_amount': 2000.00
        }
        prep_res = self.client.post(f'/api/v1/quotes/admin/quotes/{quote_id}/prepare/', prep_payload, format='json')
        self.assertEqual(prep_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(prep_res.data['status'], 'Sent to Customer')

        # 3. Customer accepts quotation and it auto-converts to an order
        self.client.force_authenticate(user=self.customer)
        accept_res = self.client.post(f'/api/v1/quotes/my-quotes/{quote_id}/respond/', {'action': 'ACCEPT'})
        self.assertEqual(accept_res.status_code, status.HTTP_200_OK)
        self.assertEqual(accept_res.data['status'], 'Converted to Order')
        self.assertIn('order_number', accept_res.data)

        # Verify order exists with line items
        converted_order = Order.objects.get(order_number=accept_res.data['order_number'])
        self.assertEqual(converted_order.status, 'Pending')
        self.assertEqual(converted_order.items.count(), 2)

    def test_09_admin_dashboard_metrics(self):
        self.client.force_authenticate(user=self.admin_user)
        res = self.client.get('/api/v1/auth/admin/analytics/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('total_orders', res.data)
        self.assertIn('total_revenue', res.data)
        self.assertIn('pending_quotations', res.data)
        self.assertIn('total_products', res.data)
        self.assertIn('recent_orders', res.data)
