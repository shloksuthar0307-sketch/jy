from datetime import timedelta
from django.core.management.base import BaseCommand
from django.utils import timezone
from apps.core.models import AuditLog, User
from apps.orders.models import Cart

class Command(BaseCommand):
    help = "Enforce DPDP Act statutory data retention policies (anonymize audit IPs >90d, purge anon carts >30d, purge inactive unverified accounts >30d)"

    def add_arguments(self, parser):
        parser.add_argument(
            '--dry-run',
            action='store_true',
            help='Report retention actions without executing deletions or anonymizations.'
        )

    def handle(self, *args, **options):
        dry_run = options.get('dry_run', False)
        now = timezone.now()
        cutoff_90_days = now - timedelta(days=90)
        cutoff_30_days = now - timedelta(days=30)

        # 1. Anonymize AuditLog IP addresses older than 90 days
        old_audit_logs = AuditLog.objects.filter(timestamp__lt=cutoff_90_days, ip_address__isnull=False)
        audit_count = old_audit_logs.count()
        if not dry_run:
            old_audit_logs.update(ip_address=None)
        self.stdout.write(f"{'[DRY-RUN] Would anonymize' if dry_run else 'Anonymized'} {audit_count} audit log IP(s) older than 90 days.")

        # 2. Delete anonymous carts older than 30 days
        old_anon_carts = Cart.objects.filter(user__isnull=True, updated_at__lt=cutoff_30_days)
        anon_cart_count = old_anon_carts.count()
        if not dry_run:
            old_anon_carts.delete()
        self.stdout.write(f"{'[DRY-RUN] Would delete' if dry_run else 'Deleted'} {anon_cart_count} stale anonymous cart(s) older than 30 days.")

        # 3. Purge inactive unverified accounts older than 30 days with no orders
        old_inactive_users = User.objects.filter(is_active=False, date_joined__lt=cutoff_30_days, orders__isnull=True)
        user_count = old_inactive_users.count()
        if not dry_run:
            old_inactive_users.delete()
        self.stdout.write(f"{'[DRY-RUN] Would delete' if dry_run else 'Deleted'} {user_count} stale unverified inactive user account(s) older than 30 days.")

        self.stdout.write(self.style.SUCCESS("Retention enforcement completed successfully."))
