import os
from django.conf import settings
from django.core.management.base import BaseCommand
from django.utils.text import slugify
from apps.products.models import Category, Product, ProductImage, ProductSpecification, ProductVariant
from apps.core.models import User

class Command(BaseCommand):
    help = 'Seeds initial 7 product categories, architectural products, and admin user'

    def add_arguments(self, parser):
        parser.add_argument(
            '--allow-admin',
            action='store_true',
            help='Allow creating admin user in production when DEBUG=False',
        )

    def handle(self, *args, **options):
        self.stdout.write("Seeding database for Jyoti Engineering...")

        # 1. Admin Superuser from Environment
        admin_email = os.getenv('SEED_ADMIN_EMAIL')
        admin_password = os.getenv('SEED_ADMIN_PASSWORD')

        if not admin_email or not admin_password:
            self.stdout.write(self.style.WARNING("SEED_ADMIN_EMAIL or SEED_ADMIN_PASSWORD not set. Skipping admin user creation."))
        elif not settings.DEBUG and not options.get('allow_admin'):
            self.stdout.write(self.style.WARNING("Refusing to seed admin user when DEBUG=False unless --allow-admin is passed."))
        else:
            if not User.objects.filter(email=admin_email).exists():
                admin_user = User.objects.create_superuser(
                    email=admin_email,
                    password=admin_password,
                    first_name="Jyoti",
                    last_name="Admin"
                )
                self.stdout.write(self.style.SUCCESS(f"Created admin superuser: {admin_email}"))
            else:
                self.stdout.write(f"Admin superuser already exists: {admin_email}")

        # 2. The 7 Core Product Categories
        categories_data = [
            {
                "name": "LED Mirrors",
                "slug": "led-mirrors",
                "description": "High-lumen illuminated smart mirrors featuring anti-fog demister pads, dual-tone CCT touch controls, and precision ambient edge glows.",
                "image_url": "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1000&q=80",
                "display_order": 1
            },
            {
                "name": "Full-Length Mirrors",
                "slug": "full-length-mirrors",
                "description": "Monumental floor-standing and leaner mirrors encased in aerospace-grade aluminum or solid brass architectural profiles.",
                "image_url": "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1000&q=80",
                "display_order": 2
            },
            {
                "name": "Wall Mirrors",
                "slug": "wall-mirrors",
                "description": "Sculptural vanity and statement wall mirrors featuring organic contours, pill geometries, and flawless silvered glass.",
                "image_url": "https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?auto=format&fit=crop&w=1000&q=80",
                "display_order": 3
            },
            {
                "name": "Custom Mirrors",
                "slug": "custom-mirrors",
                "description": "Bespoke made-to-measure mirrors with customizable beveling, bronze/grey glass tints, and bespoke integrated backlighting.",
                "image_url": "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80",
                "display_order": 4
            },
            {
                "name": "CNC Partition Walls",
                "slug": "cnc-partition-walls",
                "description": "Precision laser and waterjet cut screens for architectural spatial division in luxury residential foyers and commercial interiors.",
                "image_url": "https://images.unsplash.com/photo-1600565193348-f74bd3c7ccdf?auto=format&fit=crop&w=1000&q=80",
                "display_order": 5
            },
            {
                "name": "Custom Partition Designs",
                "slug": "custom-partition-designs",
                "description": "Tailored architectural room dividers engineered to exact site dimensions with custom PVD titanium coatings and acoustic baffles.",
                "image_url": "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1000&q=80",
                "display_order": 6
            },
            {
                "name": "Custom Long Door Handles",
                "slug": "custom-long-door-handles",
                "description": "Grand architectural pull handles machined from solid brass, grade 304 stainless steel, and fluted aluminum profiles up to 1800mm.",
                "image_url": "https://images.unsplash.com/photo-1509644851169-2acc08aa25b5?auto=format&fit=crop&w=1000&q=80",
                "display_order": 7
            },
        ]

        category_map = {}
        for cat_info in categories_data:
            cat, _ = Category.objects.update_or_create(
                slug=cat_info['slug'],
                defaults={
                    'name': cat_info['name'],
                    'description': cat_info['description'],
                    'image_url': cat_info['image_url'],
                    'display_order': cat_info['display_order'],
                    'is_active': True
                }
            )
            category_map[cat.slug] = cat
            self.stdout.write(f"Category synced: {cat.name}")

        # 3. Product Catalog with buy_now, request_quote, and hybrid purchase modes
        products_data = [
            # LED Mirrors
            {
                "title": "Aura Grand Illuminated Vanity Mirror",
                "category": "led-mirrors",
                "sku": "JY-LED-001",
                "purchase_mode": "hybrid",
                "base_price": 24500.00,
                "short_description": "Smart ambient LED backlighting with dual-touch CCT adjustment and defogger.",
                "description": "The Aura Grand combines ultra-clear 5mm distortion-free mirror glass with seamless 3000K-6000K color temperature regulation. Built for luxury residential master ensuites and boutique hospitality suites.",
                "is_featured": True,
                "stock": 15,
                "image_url": "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1000&q=80",
                "specs": [
                    ("Glass Thickness", "5mm Copper-Free Float Glass", ""),
                    ("Lighting", "High-CRI 95+ Bridgelux LEDs", "CRI 95+"),
                    ("CCT Range", "3000K Warm to 6000K Daylight", "Kelvin"),
                    ("Demister", "Integrated Heating Film with Auto-Shutoff", "45W"),
                    ("Standard Dimensions", "900mm W x 1200mm H", "mm")
                ],
                "variants": [
                    ("Standard 900x1200mm (Brushed Brass)", "JY-LED-001-BB", 0.00),
                    ("Grand 1000x1500mm (Matte Black)", "JY-LED-001-MB", 4500.00),
                ]
            },
            {
                "title": "Halo Minimalist Circular Smart Mirror",
                "category": "led-mirrors",
                "sku": "JY-LED-002",
                "purchase_mode": "buy_now",
                "base_price": 18200.00,
                "short_description": "Pure geometric circular silhouette with continuous perimeter edge illumination.",
                "description": "Crafted with precision beveling and a high-efficiency recessed LED channel that washes adjoining wall textures with soft, diffuse illumination.",
                "is_featured": True,
                "stock": 20,
                "image_url": "https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?auto=format&fit=crop&w=1000&q=80",
                "specs": [
                    ("Diameter", "800mm", "mm"),
                    ("Frame", "Ultra-Slim 8mm Anodized Aluminum", ""),
                    ("Control", "Capacitive Hidden Touch Sensor", "")
                ],
                "variants": [
                    ("800mm Diameter (Warm White 3000K)", "JY-LED-002-800", 0.00),
                    ("1000mm Diameter (Neutral White 4000K)", "JY-LED-002-1000", 3800.00),
                ]
            },

            # Full-Length Mirrors
            {
                "title": "Verona Solid Brass Arch Floor Mirror",
                "category": "full-length-mirrors",
                "sku": "JY-FLM-001",
                "purchase_mode": "hybrid",
                "base_price": 38900.00,
                "short_description": "Architectural Roman arch silhouette with heavy extruded brass edge profile.",
                "description": "A striking focal point for master dressing quarters and luxury reception lounges. Solid weighted construction prevents deflection while maintaining pristine optical clarity.",
                "is_featured": True,
                "stock": 8,
                "image_url": "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1000&q=80",
                "specs": [
                    ("Height", "2100mm", "mm"),
                    ("Width", "900mm", "mm"),
                    ("Material", "Solid Extruded Architectural Brass", ""),
                    ("Weight", "34 kg", "kg")
                ],
                "variants": [
                    ("Antique Brushed Brass", "JY-FLM-001-ABB", 0.00),
                    ("PVD Titanium Champagne Gold", "JY-FLM-001-TCG", 5500.00),
                ]
            },

            # Wall Mirrors
            {
                "title": "Soleil Asymmetric Organic Wall Mirror",
                "category": "wall-mirrors",
                "sku": "JY-WLM-001",
                "purchase_mode": "buy_now",
                "base_price": 14800.00,
                "short_description": "Fluid, nature-inspired organic curve mirror with polished pencil edge.",
                "description": "Breaks the rigidity of linear spaces. Ideal for entryway credenzas, living room accent walls, and powder rooms requiring bespoke artistic flair.",
                "is_featured": False,
                "stock": 12,
                "image_url": "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80",
                "specs": [
                    ("Dimensions", "1050mm x 750mm", "mm"),
                    ("Edge Finishing", "Diamond Machine Polished Pencil Edge", ""),
                    ("Mounting", "Four-Point Concealed Keyhole Z-Clips", "")
                ],
                "variants": []
            },

            # Custom Mirrors
            {
                "title": "Bespoke Architectural Segmented Wall Mirror",
                "category": "custom-mirrors",
                "sku": "JY-CUS-001",
                "purchase_mode": "request_quote",
                "base_price": None,
                "short_description": "Multi-pane floor-to-ceiling mirror installations tailored to room elevation blueprints.",
                "description": "Engineered directly from architect drawings with antiqued or bronze mirror segments, custom beveling, and integrated acoustic backing.",
                "is_featured": True,
                "stock": 0,
                "image_url": "https://images.unsplash.com/photo-1600565193348-f74bd3c7ccdf?auto=format&fit=crop&w=1000&q=80",
                "specs": [
                    ("Customization", "100% Made to Measure", ""),
                    ("Glass Options", "Clear, Grey Tint, Bronze Tint, Hand-Antiqued", ""),
                    ("Engineering", "Structural Backing & Precision Seam Alignment", "")
                ],
                "variants": []
            },

            # CNC Partition Walls
            {
                "title": "Jali Parametric Architectural Screen Partition",
                "category": "cnc-partition-walls",
                "sku": "JY-CNC-001",
                "purchase_mode": "request_quote",
                "base_price": None,
                "short_description": "High-precision laser cut structural partition screen for luxury spatial zoning.",
                "description": "Inspired by classical Indian geometric lattice patterns reimagined through parametric algorithms. Fabricated in marine-grade aluminum, brass, or stainless steel with flawless powder-coat or PVD finishes.",
                "is_featured": True,
                "stock": 0,
                "image_url": "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1000&q=80",
                "specs": [
                    ("Thickness", "3mm to 8mm Metal Plate", "mm"),
                    ("Cut Method", "Fiber Laser & High-Pressure Waterjet", ""),
                    ("Finish Options", "PVD Brass, Textured Black, Champagne Anodized", ""),
                    ("Mounting", "Ceiling-to-Floor Hidden Tension Channels", "")
                ],
                "variants": []
            },

            # Custom Partition Designs
            {
                "title": "Aethel Fluted Glass & Brass Partition System",
                "category": "custom-partition-designs",
                "sku": "JY-CPD-001",
                "purchase_mode": "request_quote",
                "base_price": None,
                "short_description": "Modular acoustic glass divider combining fluted architectural glass and slender brass mullions.",
                "description": "Provides visual privacy while allowing natural light transmission across dining and living suites. Fully engineered according to site elevation tolerances.",
                "is_featured": False,
                "stock": 0,
                "image_url": "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80",
                "specs": [
                    ("Glass Type", "10mm Toughened Reeded / Fluted Glass", ""),
                    ("Frame System", "Extruded Architectural Brass Channels", ""),
                    ("Site Installation", "Turnkey Installation Across India", "")
                ],
                "variants": []
            },

            # Custom Long Door Handles
            {
                "title": "Monolith Solid Knurled Brass Door Pulls (1200mm)",
                "category": "custom-long-door-handles",
                "sku": "JY-HDL-001",
                "purchase_mode": "hybrid",
                "base_price": 16500.00,
                "short_description": "Solid brass grand entrance handle pair with diamond knurled tactile grip.",
                "description": "Commanding entrance hardware engineered for massive timber, glass, or pivot doors. Machined from solid forging-grade brass billet with concealed through-bolt fixings.",
                "is_featured": True,
                "stock": 25,
                "image_url": "https://images.unsplash.com/photo-1509644851169-2acc08aa25b5?auto=format&fit=crop&w=1000&q=80",
                "specs": [
                    ("Total Length", "1200mm (Custom up to 2100mm)", "mm"),
                    ("Center-to-Center", "1050mm", "mm"),
                    ("Diameter", "35mm Solid Billet", "mm"),
                    ("Finish", "Hand-Relieved Satin Brass with Protective Hard-Wax", "")
                ],
                "variants": [
                    ("1200mm Standard Satin Brass", "JY-HDL-001-1200-SB", 0.00),
                    ("1500mm Extended Matte Black PVD", "JY-HDL-001-1500-MB", 3200.00),
                    ("1800mm Monumental Titanium Bronze", "JY-HDL-001-1800-TB", 6400.00),
                ]
            }
        ]

        for p_data in products_data:
            cat = category_map[p_data['category']]
            slug = slugify(p_data['title'])
            product, _ = Product.objects.update_or_create(
                sku=p_data['sku'],
                defaults={
                    'category': cat,
                    'title': p_data['title'],
                    'slug': slug,
                    'short_description': p_data['short_description'],
                    'description': p_data['description'],
                    'purchase_mode': p_data['purchase_mode'],
                    'base_price': p_data['base_price'],
                    'is_customizable': True,
                    'stock_quantity': p_data['stock'],
                    'is_featured': p_data['is_featured'],
                    'is_active': True,
                }
            )

            # Image
            ProductImage.objects.update_or_create(
                product=product,
                is_primary=True,
                defaults={
                    'image_url': p_data['image_url'],
                    'alt_text': p_data['title'],
                    'display_order': 1
                }
            )

            # Specs
            product.specifications.all().delete()
            for idx, (k, v, u) in enumerate(p_data['specs']):
                ProductSpecification.objects.create(
                    product=product,
                    key=k,
                    value=v,
                    unit=u,
                    display_order=idx + 1
                )

            # Variants
            product.variants.all().delete()
            for v_name, v_sku, v_adj in p_data.get('variants', []):
                ProductVariant.objects.create(
                    product=product,
                    variant_name=v_name,
                    sku=v_sku,
                    price_adjustment=v_adj,
                    stock_quantity=10
                )

            self.stdout.write(f"Product synced: {product.title} [{product.purchase_mode}]")

        self.stdout.write(self.style.SUCCESS("Catalog seeding complete for Jyoti Engineering!"))
