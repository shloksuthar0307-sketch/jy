# Jyoti Engineering — Production E-Commerce Platform
**Ahmedabad, Gujarat, India**  
*Specialists in Premium Mirrors, Customized Interior Products, and Architectural Solutions*

---

## 1. Project Overview

This repository houses the full-stack, enterprise-grade e-commerce and bespoke quotation platform for **Jyoti Engineering**, built with **React 18 + Vite + TypeScript + Tailwind CSS** on the frontend and **Django 5 + Django REST Framework** on the backend, supporting both **PostgreSQL** and zero-config **SQLite**.

### Business Baseline
- **15 Years of Industry Experience**
- **500+ Completed Projects** across residential and commercial sectors
- **100+ Prestigious Clients**
- **7 Core Product Categories:** LED Mirrors, Full-Length Mirrors, Wall Mirrors, Custom Mirrors, CNC Partition Walls, Custom Partition Designs, Custom Long Door Handles.
- **3 Dynamic Purchase Modes:** `buy_now`, `request_quote`, `hybrid`.

---

## 2. Architecture & Modules

The platform is structured into clean backend Django applications and modern TypeScript React frontend:
- **Core (`apps.core`):** Authentication with JWT rotation, blacklisting, case-insensitive email normalization, customer profiles, address book, and admin analytics.
- **Products (`apps.products`):** Catalog management with categories, specifications, variants, and purchase mode controls.
- **Quotations (`apps.quotations`):** Custom architectural quote submissions with file upload validation (magic byte checking), formal quotation preparation, and conversion to orders.
- **Orders (`apps.orders`):** State-machine order tracking, stock allocation & locking, centralized Decimal money pricing engine, and cart lifecycle management.
- **Payments (`apps.payments`):** Sovereign YouPI UPI gateway integration, cryptographic HMAC-SHA256 V2 webhook processing, automated reconciliation, and Cash on Delivery (COD) confirmation.
- **Communications (`apps.communications`):** Contact enquiries with honeypot protection and system health monitoring.

---

## 3. Quick Start Guide

### Start the Backend API (Django 5)
```bash
cd backend
python -m venv venv
source venv/bin/activate  # Or .\venv\Scripts\Activate.ps1 on Windows
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver 127.0.0.1:8000
```

### Start the Frontend Application (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Access the application at `http://localhost:5173/`.

---

## 4. Production Checklist

Before deploying Jyoti Engineering to production, verify each of the following mandatory steps:

1. **Environment Variables:**
   - Copy `.env.example` to `.env` and fill all values.
   - Set `DEBUG=False`.
   - Set `SECRET_KEY` to a securely generated random secret:
     ```bash
     python -c "import secrets; print(secrets.token_urlsafe(50))"
     ```
   - Set `ALLOWED_HOSTS` to your production domain(s) (e.g., `jyotiengineering.example,api.jyotiengineering.example`).
   - Set `ADMIN_URL` to a custom obfuscated admin path (e.g., `ops-admin/`).
   - Configure PostgreSQL `DATABASE_URL`.
   - Set `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS` to the frontend origin.

2. **YouPI Sovereign UPI Gateway Configuration:**
   - Set live microservice endpoints and credentials in `.env`:
     - `YOUPI_BASE_URL`: Sovereign gateway API URL (e.g. `https://pay.jyotiengineering.com` in production; requires https:// when DEBUG=False)
     - `YOUPI_CHECKOUT_URL`: Hosted UPI checkout portal URL (e.g. `https://checkout.jyotiengineering.com`; requires https:// when DEBUG=False)
     - `YOUPI_MERCHANT_ID`: Merchant UUID registered on YouPI
     - `YOUPI_MERCHANT_KEY`: 32+ character live merchant API key (`mk_live_...`)
     - `YOUPI_WEBHOOK_SECRET`: 32+ character HMAC secret matching YouPI gateway
     - `YOUPI_RETURN_URL`: Callback URL on storefront (e.g. `https://jyotiengineering.com/payment-callback`)
   - Configure the webhook endpoint in the YouPI Admin Control Center:
     - URL: `https://<api-domain>/api/v1/payments/youpipg/webhook/`
     - Signed with HMAC-SHA256 V2 timestamped format
     - Subscribed Events: `RECONCILED`, `OBSERVED_SUCCESS`, `FAILED`, `CANCELLED`

3. **Database Migrations:**
   ```bash
   python manage.py migrate
   ```

4. **Static Assets Collection:**
   ```bash
   python manage.py collectstatic --noinput
   ```

5. **Security Validation:**
   - Run deployment security checks:
     ```bash
     python manage.py check --deploy
     ```
   - Ensure SSL certificates and reverse proxy headers (`SECURE_PROXY_SSL_HEADER`) are configured in Nginx/Caddy.
   - Set Nginx upload size limit in the server block (`client_max_body_size 16m;`) to reject oversized quote request uploads early before proxying to backend:
     ```nginx
     client_max_body_size 16m;
     ```

6. **Periodic Maintenance Cron:**
   - Schedule the guest cart cleanup command to run daily via cron:
     ```cron
     0 3 * * * cd /path/to/backend && /path/to/venv/bin/python manage.py purge_stale_carts --days 30
     ```
   - Schedule stale pending order cancellation every 10 minutes to restore hoarded stock:
     ```cron
     */10 * * * * cd /path/to/backend && /path/to/venv/bin/python manage.py cancel_stale_orders --minutes 30
     ```

7. **Reverse Proxy, Cookie & Cache Infrastructure:**
   - Ensure reverse proxy (e.g. Nginx, Cloudflare) **overwrites** (never blindly appends) `X-Forwarded-For`.
   - Set `NUM_PROXIES=1` (or matching your proxy layer count).
   - Set `SECURE_PROXY_SSL_HEADER=True` when running behind a TLS-terminating reverse proxy to prevent redirect loops with `SECURE_SSL_REDIRECT=True`.
   - Set `SESSION_COOKIE_DOMAIN=.jyotiengineering.com` (parent domain) when deploying frontend on `app.jyotiengineering.com` and API on `api.jyotiengineering.com` so HttpOnly refresh tokens and session cookies function across subdomains.
   - Set `REDIS_URL` in production for distributed caching and rate limiting across Gunicorn workers.
   - Note: Django fails startup when `DEBUG=False` if `CORS_ALLOWED_ORIGINS` or `CSRF_TRUSTED_ORIGINS` contain `localhost` or `127.0.0.1`.

8. **Dependency & Driver Notes:**
   - `psycopg2-binary==2.9.12` is included for zero-compile environments; for large-scale enterprise deployments, compile from source or migrate to `psycopg[binary]>=3.1`.
   - `@rollup/wasm-node` is pinned in `frontend/package.json` to guarantee platform-independent WebAssembly bundling across CI and container runtimes.

9. **Media Storage:**
   - Serve quote attachments through the authenticated backend download endpoint (`/api/v1/quotes/attachments/<uuid>/download/`).
   - For ephemeral hosts, enable private cloud storage with `USE_S3=True` and configure `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_STORAGE_BUCKET_NAME`, and `AWS_S3_REGION_NAME`.
