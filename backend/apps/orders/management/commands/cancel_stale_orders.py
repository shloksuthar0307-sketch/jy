from datetime import timedelta
from django.core.management.base import BaseCommand
from django.utils import timezone
from django.db import transaction
from apps.orders.models import Order
from apps.payments.models import Payment
from apps.payments.youpi_adapter import YouPIClient

class Command(BaseCommand):
    help = "Cancel pending unpaid orders older than 30 minutes to release reserved inventory."

    def add_arguments(self, parser):
        parser.add_argument(
            '--minutes',
            type=int,
            default=30,
            help='Age threshold in minutes (default: 30 minutes).'
        )

    def handle(self, *args, **options):
        minutes = options['minutes']
        cutoff = timezone.now() - timedelta(minutes=minutes)

        stale_orders = Order.objects.filter(
            status='Pending',
            payment_status__in=['Pending', 'Unpaid'],
            created_at__lt=cutoff
        )

        cancelled_count = 0
        for order in stale_orders:
            with transaction.atomic():
                try:
                    locked_order = Order.objects.select_for_update().get(id=order.id)
                    if locked_order.status != 'Pending':
                        continue

                    # Check associated payment
                    payment = Payment.objects.select_for_update().filter(order=locked_order).first()
                    if payment and payment.status not in ('INITIATED', 'FAILED', 'EXPIRED'):
                        # Skip orders whose payment is active or settled
                        continue

                    if payment and payment.provider == 'YOUPI_UPI' and payment.gateway_payment_id:
                        try:
                            client = YouPIClient()
                            client.cancel_session(
                                payment.gateway_payment_id,
                                reason="Cancelled due to stale pending order timeout"
                            )
                        except Exception as gw_err:
                            self.stderr.write(f"Warning: could not cancel gateway session {payment.gateway_payment_id}: {gw_err}")

                        payment.status = 'CANCELLED'
                        payment.failure_reason = "Cancelled due to stale pending order timeout"
                        payment.save()

                    locked_order.transition_to('Cancelled')
                    locked_order.save()
                    cancelled_count += 1
                except Exception as e:
                    self.stderr.write(f"Error cancelling stale order {order.order_number}: {e}")

        self.stdout.write(
            self.style.SUCCESS(
                f"Successfully cancelled {cancelled_count} stale pending order(s) older than {minutes} minutes."
            )
        )
