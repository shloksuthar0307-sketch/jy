# Jyoti Engineering — Security Architecture & Threat Model

## 1. System Architecture Overview

Jyoti Engineering operates an enterprise e-commerce platform specializing in architectural luxury mirrors, custom CNC metalwork, and precision engineering fabrication.

```
                           +---------------------------+
                           |  Client Browser / Mobile  |
                           +-------------+-------------+
                                         | HTTPS (TLS 1.3)
                                         v
                     +---------------------------------------+
                     |    Caddy Edge Reverse Proxy / WAF     |
                     |  - TLS termination & HSTS Preload     |
                     |  - Overwrite X-Forwarded-For          |
                     |  - Request Body Limit (16MB)          |
                     |  - /admin/ IP Restriction             |
                     +-------------------+-------------------+
                                         |
             +---------------------------+---------------------------+
             |                                                       |
             v                                                       v
+-------------------------+                             +-------------------------+
|   React 18 SPA Frontend |                             |   Gunicorn / Django 5   |
|  - Vite, Tailwind, TS   |                             |  - Django REST Framework|
|  - Token in memory      |                             |  - Argon2 Password Hash |
|  - Refresh HttpOnly     |                             |  - Role-Based Access    |
|  - Validated YouPI URL  |                             |  - Structured JSON Logs |
+-------------------------+                             +------------+------------+
                                                                     |
                                           +-------------------------+-------------------------+
                                           |                                                   |
                                           v                                                   v
                              +-------------------------+                         +-------------------------+
                              |   PostgreSQL 16 DB      |                         |      Redis 7 Cache      |
                              |  - Strict constraints   |                         |  - Rate limiting        |
                              |  - Row-level atomic locks|                         |  - Axes login lockouts  |
                              +-------------------------+                         +-------------------------+
```

---

## 2. Threat Model

### Threat A: Sovereign UPI Gateway (YouPI) & Webhook Manipulation
* **Attack Vectors:**
  - Signature forgery via downgraded V1 format.
  - Replay attacks using previous valid webhook payloads.
  - Amount / parameter tampering (paying INR 1.00 for an INR 50,000.00 mirror).
  - Out-of-order state confusion (gateway sending `FAILED` after payment was confirmed `SUCCESS`).
  - Premature or optimistic order confirmation before bank statement reconciliation.
* **Security Controls Implemented:**
  - Strict V2 Signature Enforcement: Requires `X-Gateway-Signature-V2` (`HMAC-SHA256(timestamp.body)`) within a 300-second drift tolerance window; V1 signatures are unconditionally rejected.
  - Payload Cryptographic Validation: Compares `paymentId` against `payment.gateway_payment_id` and exact `Decimal` amount against `order.total_amount`. Any mismatch immediately transitions the payment to `FAILED` with settlement state `TAMPERING_DETECTED`.
  - Terminal-State Guard: Payments in `SUCCESS` or `REFUNDED` states ignore subsequent `FAILED`, `EXPIRED`, or `CANCELLED` events.
  - Reconciled Guard: If a `RECONCILED` event arrives for a `Cancelled` or `Refunded` order, the order is NOT marked `Paid`; the payment is isolated into `MANUAL_REVIEW`.
  - Non-Locking Session Creation: Gateway session creation occurs optimistically before acquiring database row locks.

### Threat B: Quotation CAD/CAM File Uploads
* **Attack Vectors:**
  - Malicious executables or polyglot files disguised with CAD extensions (`.dwg`, `.dxf`, `.step`).
  - Storage exhaustion attacks through high-frequency large file uploads.
  - Path traversal and arbitrary file overwrite via unsanitized file names.
  - Malicious script execution via inline browser rendering of uploaded files.
* **Security Controls Implemented:**
  - Magic Byte Validation:
    - DWG files are validated against the AutoCAD version specification (`AC10xx` regex). Corrupted or null-byte headers (`AC10\x00\x00`) are rejected.
    - DXF files are validated as ASCII/UTF-8 text containing valid header tokens (`0\nSECTION` or standard DXF header comments) and rejected if binary null bytes (`\x00`) exist.
    - Executables (`MZ`, `\x7fELF`, `#!`) are blocked across all uploads.
  - Early Size Checks: `QuoteSubmitView` checks HTTP `Content-Length` upon entry and rejects payloads > 16 MB with HTTP 413 before parsing.
  - Rate Limiting & Quotas: Per-user/IP upload quota capped at 20 submissions per 24-hour rolling window.
  - Safe Downloads: Attachments are served strictly with `as_attachment=True` and `X-Content-Type-Options: nosniff`.
  - Orphan Purge Automation: `purge_orphan_attachments` command deletes unreferenced media files.
  - Antivirus Hook: `QUOTE_AV_SCAN` configuration hook for clamav integration.

### Threat C: Administrative Privilege Escalation & Dual Authorization
* **Attack Vectors:**
  - Inadvertent Django `is_staff=True` flag granting customer support or read-only viewers access to financial or write endpoints.
  - Single administrator unilaterally issuing unauthorized refunds or overriding payments.
  - Tampering with historical audit logs.
* **Security Controls Implemented:**
  - Removal of `or is_staff` Bypass: Explicit permissions hierarchy (`IsSupportOrHigher`, `IsPaymentAdminOrHigher`, `IsFinanceAdminOrHigher`, `IsAdminReadOnlyOrWriteRole`).
  - Strict Safe-Method Boundaries: `VIEWER` role is restricted strictly to `SAFE_METHODS` (`GET`, `HEAD`, `OPTIONS`).
  - Dual Authorization Refund Workflow: Two-step approval where `approved_by != requested_by`. Completing a refund requires an `APPROVED` state.
  - Immutable Audit Logs: `AuditLog` and `PaymentAdminAuditLog` models have `has_delete_permission = False` and `has_change_permission = False` in Django Admin.

### Threat D: Authentication, Tokens & Verification Hijacking
* **Attack Vectors:**
  - Verification token reuse for password resets.
  - Password brute force bypassing IP throttling via residential proxies.
  - Refresh token theft and token family replay.
* **Security Controls Implemented:**
  - Token Isolation: Distinct HMAC key salt (`django.core.signing.TimestampSigner(salt='core.email_verify')` and custom generators) ensuring email verification tokens cannot be used as password reset tokens.
  - Account Lockout Keying: `django-axes` configured to key lockouts on `['username']` alone, preventing attackers from evading lockouts by rotating IP addresses.
  - Refresh Token Hardening:
    - Dedicated `JWT_SIGNING_KEY` isolated from Django's `SECRET_KEY`.
    - Token lifetimes: 15-minute access token, 7-day customer refresh token, 8-hour admin refresh token.
    - Refresh token cookies: `HttpOnly`, `Secure` in production, `SameSite=Lax`.
    - Automated token blacklist and family revocation upon reuse detection.

### Threat E: DPDP Act 2023 Compliance & PII Sanitization
* **Attack Vectors:**
  - Sensitive banking details (UTRs, VPAs) and customer emails leaked in operational logs.
  - Inability to comply with statutory Right to Access or Right to Erasure requests.
* **Security Controls Implemented:**
  - Log Sanitization: `sanitize_log_text` masks email addresses (`j***@example.com`), UPI VPAs (`m***@okaxis`), and truncates UTRs to last 4 digits (`****1234`).
  - Statutory Data Export: `GET /api/v1/auth/profile/export/` provides a comprehensive JSON export of profile, addresses, orders, quotations, and active cart.
  - Statutory Erasure: `DELETE /api/v1/auth/profile/` anonymizes personal information, cancels pending orders, and records audit actions while retaining tax records per CGST Act Sec 36.
  - Automated Retention Enforcement: `enforce_retention` management command zeroes out audit IPs older than 90 days, deletes anonymous carts older than 30 days, and purges inactive unverified accounts.

---

## 3. Defense-in-Depth Controls Matrix

| Control Domain | Implementation File | Verification Mechanism |
|---|---|---|
| **Hardcoded Secret Elimination** | `backend/jyoti_backend/settings.py` | `test_c1_settings_security.py` |
| **Atomic Inventory Reservation** | `backend/apps/orders/views.py` | `test_h1_stock_leak.py`, `test_invariants.py` |
| **Admin Role Isolation** | `backend/apps/core/permissions.py` | `test_h2_admin_roles.py` |
| **HMAC V2 Webhook Hardening** | `backend/apps/payments/views.py` | `test_h3_webhook_hardening.py` |
| **Order/Payment Divergence Guard** | `backend/apps/orders/management/commands/cancel_stale_orders.py` | `test_h4_order_payment_divergence.py` |
| **Token Salt Isolation** | `backend/apps/core/tokens.py` | `test_p2_1_auth_tokens.py` |
| **Redis Throttling & Email Lockout** | `backend/apps/core/throttling.py` | `test_m3_rate_limiting.py` |
| **Admin MFA & Immutable Audits** | `backend/apps/payments/admin.py` | `test_p2_3_admin_protection.py` |
| **Dual Authorization Refunds** | `backend/apps/payments/admin_views.py` | `test_m1_refund_workflow.py` |
| **Cart Line Caps & Null Variant Unique**| `backend/apps/orders/models.py` | `test_p3_1_order_caps.py` |
| **CAD Magic Byte & Size Rejection** | `backend/apps/quotations/views.py` | `test_p3_2_quotation_hardening.py` |
| **Optimistic Gateway Session Creation** | `backend/apps/payments/views.py` | `test_p3_3_session_creation.py` |
| **PII & UTR Log Sanitization** | `backend/apps/payments/sanitizer.py` | `test_p3_4_log_sanitization.py` |
| **DPDP Export & Retention Purge** | `backend/apps/core/views.py` | `test_p3_5_dpdp_retention.py` |
| **Production Settings Validation** | `backend/jyoti_backend/settings.py` | `test_p4_1_prod_settings.py` |
| **Request ID & Structured JSON Logging** | `backend/jyoti_backend/middleware.py`| `test_p4_2_middleware_logging.py` |
| **Hashed Requirements Lockfile** | `backend/requirements.lock` | `test_m6_dependencies.py` |
| **Production Deployment Manifests** | `deploy/` | `test_p4_4_deployment_files.py` |
| **Frontend Checkout & Role Hardening**| `frontend/src/pages/CheckoutPage.tsx` | `test_low_items.py` |
| **Automated CI/CD Security Pipeline**| `.github/workflows/ci.yml` | GitHub Actions workflow execution |
| **State Machine Invariant Verification**| `backend/tests/test_invariants.py` | Hypothesis 100+ iteration runs |

---

## 4. Local Security Verification & Audit Commands

### A. Run Full Test Suite
```bash
python -m pytest backend/tests
```

### B. Run Property-Based Invariant Tests
```bash
python -m pytest backend/tests/test_invariants.py
```

### C. Run Django Deployment Security Check
```bash
python -c "
import os, subprocess
env = os.environ.copy()
env['DEBUG'] = 'False'
env['SECRET_KEY'] = 'c'*60
env['JWT_SIGNING_KEY'] = 'j'*40
env['DATABASE_URL'] = 'postgres://user:pass@localhost:5432/jyotidb'
env['REDIS_URL'] = 'redis://localhost:6379/0'
env['ALLOWED_HOSTS'] = 'api.jyotiengineering.com,jyotiengineering.com'
env['CORS_ALLOWED_ORIGINS'] = 'https://jyotiengineering.com'
env['CSRF_TRUSTED_ORIGINS'] = 'https://jyotiengineering.com'
env['YOUPI_BASE_URL'] = 'https://gateway.youpi.in'
env['YOUPI_CHECKOUT_URL'] = 'https://checkout.youpi.in'
env['YOUPI_MERCHANT_KEY'] = 'k'*40
env['YOUPI_WEBHOOK_SECRET'] = 'w'*40
env['EMAIL_BACKEND'] = 'django.core.mail.backends.smtp.EmailBackend'
res = subprocess.run(['python', 'backend/manage.py', 'check', '--deploy'], env=env)
exit(res.returncode)
"
```

### D. Run Python & Node Dependency Audits
```bash
pip-audit -r backend/requirements.txt
cd frontend && npm audit --audit-level=high
```

### E. Run SAST Static Analysis
```bash
bandit -r backend/apps/ backend/jyoti_backend/ -ll -x backend/tests/
```
