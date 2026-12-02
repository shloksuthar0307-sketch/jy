# Jyoti Engineering Security & Operational Runbooks

## Runbook 1: Rotating YouPI Payment Gateway Secrets (Zero-Downtime)
1. **Trigger:** Scheduled 90-day secret rotation, team personnel change, or potential secret exposure.
2. **Dashboard Step:** Log into the official YouPI Merchant Portal with hardware 2FA.
3. **Generate Secondary Key:** Under API Credentials, create a secondary Merchant Key (`mk_live_...`) and Webhook Secret (`whsec_...`).
4. **Deploy Staged Update:**
   - In production environment / vault, update `YOUPI_MERCHANT_KEY` with the newly generated key.
   - Reload Gunicorn processes: `docker compose -f deploy/docker-compose.prod.yml exec backend kill -HUP 1`.
5. **Verify Live Payment:** Execute a test UPI transaction of INR 10.00. Confirm successful payment transition and webhook HMAC-SHA256 V2 verification.
6. **Decommission Old Credentials:** Revoke the old Merchant Key and Webhook Secret in the YouPI Merchant Portal.

---

## Runbook 2: Forged Payment Response / Tampering Incident Response
1. **Trigger:** `CRITICAL SECURITY ALERT: Webhook tampering detected` logged in `security` logger or payment settlement state `TAMPERING_DETECTED`.
2. **Immediate Containment:**
   - The webhook handler automatically rejects mismatched amounts or payment IDs with HTTP 400 and transitions `Payment.settlement_state = 'TAMPERING_DETECTED'`.
   - The associated Order is held in status `Pending` (never marked `Paid` or `Confirmed`).
3. **Investigation:**
   - Query `AuditLog` and `WebhookDelivery`:
     ```python
     python manage.py shell -c "
     from apps.payments.models import WebhookDelivery, Payment
     for w in WebhookDelivery.objects.filter(processed=True).order_by('-delivered_at')[:10]:
         print(w.delivery_id, w.event_type, w.error_message)
     "
     ```
   - Check source IP of the request against YouPI Gateway CIDR ranges.
4. **Resolution:**
   - If spoofed: Blacklist attacker IP at reverse-proxy (Caddy / Cloudflare).
   - If genuine gateway drift: Reconcile manually via `AdminManualReconcileActionView` after banking statement verification.

---

## Runbook 3: Secret Leakage Emergency Response
1. **Trigger:** Notification from GitGuardian, GitHub secret scanning, or team report.
2. **Triage:** Identify which secret was leaked (`SECRET_KEY`, `JWT_SIGNING_KEY`, `YOUPI_*`, `DATABASE_URL`).
3. **Containment Steps:**
   - If `JWT_SIGNING_KEY` or `SECRET_KEY`:
     - Generate a new random 64-char key: `python -c "import secrets; print(secrets.token_urlsafe(50))"`.
     - Invalidate all active user tokens: `python manage.py shell -c "from rest_framework_simplejwt.token_blacklist.models import OutstandingToken, BlacklistedToken; [BlacklistedToken.objects.get_or_create(token=t) for t in OutstandingToken.objects.all()]"`.
     - Restart backend services.
   - If `DATABASE_URL`:
     - Rotate PostgreSQL password immediately in Postgres and update `.env.production`.
     - Terminate active client connections: `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE usename = 'jyotiuser';`.

---

## Runbook 4: Automated & Manual PostgreSQL Backup and Recovery
1. **Backup Execution:**
   - Run the backup script: `bash deploy/backup-postgres.sh`.
   - Script stores `jyotidb_YYYYMMDD_HHMMSS.sql.gz` along with its SHA-256 checksum file.
2. **Disaster Recovery / Restore:**
   - Verify checksum: `sha256sum -c jyotidb_YYYYMMDD_HHMMSS.sql.gz.sha256`.
   - Restore database:
     ```bash
     gunzip -c jyotidb_YYYYMMDD_HHMMSS.sql.gz | docker compose -f deploy/docker-compose.prod.yml exec -T postgres psql -U jyotiuser -d jyotidb
     ```

---

## Runbook 5: Production Go-Live Security Checklist
- [ ] `DEBUG=False` verified in environment.
- [ ] `python manage.py check --deploy` passes with zero fatal issues.
- [ ] All database migrations applied (`python manage.py migrate`).
- [ ] Admin password hashed with Argon2 (`PASSWORD_HASHERS[0]`).
- [ ] Static files collected (`python manage.py collectstatic --noinput`).
- [ ] Reverse proxy Caddy active with HTTPS, HSTS preload, and body limits.
- [ ] Redis caching active and responding to PING.
- [ ] YouPI UPI webhook endpoint responds to test webhook with signature verification.
- [ ] DPDP user data retention cron / command scheduled (`enforce_retention`).
