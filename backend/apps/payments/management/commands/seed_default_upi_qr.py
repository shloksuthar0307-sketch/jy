from django.core.management.base import BaseCommand
from apps.payments.admin_views import ensure_default_upi_account


class Command(BaseCommand):
    help = 'Idempotently seeds the default Jyoti Engineering UPI account configuration if none exists.'

    def handle(self, *args, **options):
        account = ensure_default_upi_account()
        if account:
            self.stdout.write(self.style.SUCCESS(f"Seeded default UPI account: {account.account_identifier}"))
        else:
            self.stdout.write("UPI account configuration already exists; no changes made.")
