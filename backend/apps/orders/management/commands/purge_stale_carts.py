from datetime import timedelta
from django.utils import timezone
from django.core.management.base import BaseCommand
from apps.orders.models import Cart

class Command(BaseCommand):
    help = 'Purges guest carts older than 30 days (or specified days).'

    def add_arguments(self, parser):
        parser.add_argument(
            '--days',
            type=int,
            default=30,
            help='Number of days of inactivity before a guest cart is purged (default: 30)'
        )

    def handle(self, *args, **options):
        days = options.get('days', 30)
        cutoff = timezone.now() - timedelta(days=days)

        stale_carts = Cart.objects.filter(user__isnull=True, updated_at__lt=cutoff)
        count = stale_carts.count()
        stale_carts.delete()

        self.stdout.write(self.style.SUCCESS(f"Successfully purged {count} stale guest cart(s) older than {days} days."))
