import csv
import json
import logging
import re
import time
import uuid
from datetime import datetime, timedelta
from decimal import Decimal
from urllib.parse import urlencode

from django.conf import settings
from django.db import IntegrityError, connection, transaction
from django.db.models import Avg, Count, F, Max, Q, Sum
from django.db.models.functions import TruncDate, TruncMonth, TruncWeek
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.models import User
from apps.orders.models import Order  
from .admin_serializers import (
    AdminUserRoleUpdateSerializer,
    AdminUserSerializer,
    GatewayAccountConfigSerializer,
    PaymentAdminAuditLogSerializer,
    PaymentAdminTransactionSerializer,
    PaymentDetailAdminSerializer,
    ReconciliationActionSerializer,
    RefundActionSerializer,
    RefundCreateSerializer,
    RefundRecordSerializer,
    WebhookAdminSerializer,
)
from .models import (
    GatewayAccountConfig,
    Payment,
    PaymentAdminAuditLog,
    PaymentAuditLog,
    RefundRecord,
    WebhookDelivery,
)
from .permissions import (
    CanManageGatewayConfig,
    CanManageRefunds,
    CanPerformManualReconciliation,
    IsAdminViewerOrHigher,
    IsFinanceAdminOrHigher,
    IsPaymentAdminOrHigher,
    IsSuperAdminRole,
    get_user_role,
)
from .youpi_adapter import YouPIClient
from .reconciliation import (
    TERMINAL_PAYMENT_STATUSES,
    apply_reconciled_settlement,
    verify_gateway_amount_and_payment_id,
)
from apps.core.views import get_client_ip

logger = logging.getLogger('security')


def is_valid_uuid(val):
    try:
        uuid.UUID(str(val))
        return True
    except (ValueError, AttributeError, TypeError):
        return False


def sanitize_csv_cell(val):
    """Neutralizes spreadsheet formula injection (CWE-1236) on exported CSV cells."""
    if val is None:
        return ''
    s = str(val)
    if s and (s[0] in ('=', '+', '-', '@', '\t', '\r') or s.lstrip()[:1] in ('=', '+', '-', '@')):
        return "'" + s
    return s


def check_admin_password_confirmation(request):
    for key in ('confirm_password', 'password', 'admin_password'):
        if key in request.data and request.data.get(key) is not None:
            return request.user.check_password(str(request.data.get(key)))
    require_reauth = getattr(settings, 'REQUIRE_ADMIN_REAUTH', not getattr(settings, 'DEBUG', False))
    if require_reauth or request.headers.get('X-Require-Reauth'):
        return False
    return True


def _has_csv_export_permission(request):
    return (
        IsFinanceAdminOrHigher().has_permission(request, None) or
        IsPaymentAdminOrHigher().has_permission(request, None)
    )


def _parse_date_param(raw_val, param_name):
    if not raw_val:
        return None, None
    try:
        return datetime.strptime(str(raw_val).strip(), '%Y-%m-%d').date(), None
    except (ValueError, TypeError):
        return None, Response(
            {'error': f"Invalid '{param_name}' date format. Expected YYYY-MM-DD."},
            status=status.HTTP_400_BAD_REQUEST
        )


UPI_VPA_REGEX = re.compile(r'^[\w.\-]+@[\w.\-]+$')
ALLOWED_REPORT_TYPES = {'daily', 'failed', 'reconciliation', 'cod', 'refund'}





def log_admin_action(request, action, target_type, target_id, prev_state=None, new_state=None, reason=''):
    admin = request.user if request.user.is_authenticated else None
    email = admin.email if admin else 'ANONYMOUS'
    role = get_user_role(admin) or 'UNKNOWN'
    ip = get_client_ip(request)

    return PaymentAdminAuditLog.objects.create(
        admin=admin,
        admin_email=email,
        admin_role=role,
        action=action,
        target_resource_type=target_type,
        target_resource_id=str(target_id),
        previous_state=prev_state or {},
        new_state=new_state or {},
        ip_address=ip,
        reason=reason,
    )


class AdminPaymentDashboardView(APIView):
    """
    Returns real-time aggregated payment gateway statistics from the live database.
    """
    permission_classes = [IsAdminViewerOrHigher]

    def get(self, request):
        now = timezone.now()
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)

        # High-level aggregations
        total_tx = Payment.objects.count()
        attempts = Payment.objects.exclude(provider='COD').count()
        reconciled = Payment.objects.filter(reconciliation_status='RECONCILED', status='SUCCESS').count()
        failed = Payment.objects.filter(status='FAILED').count()
        pending = Payment.objects.filter(status__in=['INITIATED', 'PENDING_VERIFICATION']).count()
        pending_reconcile = Payment.objects.filter(
            reconciliation_status__in=['PENDING', 'PENDING_BANK_RECONCILIATION']
        ).count()

        reconciled_sum = Payment.objects.filter(
            reconciliation_status='RECONCILED', status='SUCCESS'
        ).aggregate(total=Sum('amount'))['total'] or Decimal('0.00')

        today_rev = Payment.objects.filter(
            reconciliation_status='RECONCILED', status='SUCCESS', updated_at__gte=today_start
        ).aggregate(total=Sum('amount'))['total'] or Decimal('0.00')

        avg_val = Payment.objects.filter(
            reconciliation_status='RECONCILED', status='SUCCESS'
        ).aggregate(avg=Avg('amount'))['avg'] or Decimal('0.00')

        refund_sum = RefundRecord.objects.filter(
            status='COMPLETED'
        ).aggregate(total=Sum('amount'))['total'] or Decimal('0.00')

        cod_count = Payment.objects.filter(provider='COD').count()
        cod_amount = Payment.objects.filter(provider='COD').aggregate(total=Sum('amount'))['total'] or Decimal('0.00')

        # Success rate calculation
        finished_payments = Payment.objects.filter(status__in=['SUCCESS', 'FAILED']).count()
        success_rate = (reconciled / finished_payments * 100) if finished_payments > 0 else 0.0

        # Recent activities
        recent_tx = Payment.objects.select_related('order', 'order__user').order_by('-created_at')[:5]
        recent_webhooks = WebhookDelivery.objects.order_by('-received_at')[:5]
        reconcile_discrepancies = Payment.objects.filter(
            Q(reconciliation_status__in=['MANUAL_REVIEW', 'FAILED']) |
            Q(settlement_state__in=['TAMPERING_DETECTED', 'AMOUNT_MISMATCH'])
        ).select_related('order', 'order__user').order_by('-updated_at')[:5]

        return Response({
            'stats': {
                'total_transactions': total_tx,
                'total_payment_attempts': attempts,
                'successful_reconciled_payments': reconciled,
                'failed_payments': failed,
                'pending_payments': pending,
                'pending_reconciliation': pending_reconcile,
                'total_reconciled_amount': f"{Decimal(str(reconciled_sum)):.2f}",
                'todays_revenue': f"{Decimal(str(today_rev)):.2f}",
                'average_transaction_value': f"{Decimal(str(avg_val)):.2f}",
                'refund_amount': f"{Decimal(str(refund_sum)):.2f}",
                'cod_orders': cod_count,
                'cod_amount': f"{Decimal(str(cod_amount)):.2f}",
                'payment_success_rate': round(success_rate, 1),
            },
            'recent_transactions': PaymentAdminTransactionSerializer(recent_tx, many=True).data,
            'recent_webhooks': WebhookAdminSerializer(recent_webhooks, many=True).data,
            'discrepancies': PaymentAdminTransactionSerializer(reconcile_discrepancies, many=True).data,
            'timestamp': now.isoformat(),
        })


class AdminPaymentAnalyticsView(APIView):
    """
    Provides real database-computed chart series for transactions, revenue, and success rates.
    """
    permission_classes = [IsAdminViewerOrHigher]

    def get(self, request):
        now = timezone.localtime(timezone.now())
        to_date = lambda val: val.date() if isinstance(val, datetime) else val

        # 1. Daily series (last 30 days) in a single TruncDate query
        start_30d = (now - timedelta(days=29)).replace(hour=0, minute=0, second=0, microsecond=0)
        daily_rows = (
            Payment.objects.filter(created_at__gte=start_30d)
            .annotate(day=TruncDate('created_at'))
            .values('day')
            .annotate(
                volume=Count('id'),
                success=Count('id', filter=Q(reconciliation_status='RECONCILED', status='SUCCESS')),
                failed=Count('id', filter=Q(status='FAILED')),
                revenue=Sum('amount', filter=Q(reconciliation_status='RECONCILED', status='SUCCESS')),
            )
        )
        daily_map = {
            to_date(row['day']).strftime('%Y-%m-%d'): row
            for row in daily_rows if row['day']
        }

        daily_series = []
        for i in range(29, -1, -1):
            day_dt = (now - timedelta(days=i)).date()
            date_label = day_dt.strftime('%Y-%m-%d')
            row = daily_map.get(date_label, {})
            daily_series.append({
                'date': date_label,
                'volume': row.get('volume', 0) or 0,
                'success': row.get('success', 0) or 0,
                'failed': row.get('failed', 0) or 0,
                'revenue': float(row.get('revenue') or Decimal('0.00')),
            })

        # 2. Payment Method Distribution
        providers = Payment.objects.values('provider').annotate(
            count=Count('id'),
            volume=Sum('amount')
        ).order_by('-count')

        method_dist = [
            {
                'provider': p['provider'],
                'count': p['count'],
                'volume': float(p['volume'] or 0)
            } for p in providers
        ]

        # 3. Weekly Revenue (last 8 weeks) in a single TruncWeek query
        current_monday_dt = (now - timedelta(days=now.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)
        start_8w = current_monday_dt - timedelta(weeks=7)
        weekly_rows = (
            Payment.objects.filter(
                reconciliation_status='RECONCILED',
                status='SUCCESS',
                created_at__gte=start_8w,
            )
            .annotate(week_start=TruncWeek('created_at'))
            .values('week_start')
            .annotate(revenue=Sum('amount'))
        )
        weekly_map = {
            to_date(row['week_start']): float(row['revenue'] or Decimal('0.00'))
            for row in weekly_rows if row['week_start']
        }

        weekly_series = []
        for w in range(7, -1, -1):
            w_monday = (current_monday_dt - timedelta(weeks=w)).date()
            weekly_series.append({
                'week': f"W-{8 - w}",
                'label': w_monday.strftime('%d %b'),
                'revenue': weekly_map.get(w_monday, 0.0),
            })

        # 4. Monthly Revenue (last 6 months) in a single TruncMonth query
        months_list = []
        for offset in range(5, -1, -1):
            m = now.month - offset
            y = now.year
            while m <= 0:
                m += 12
                y -= 1
            months_list.append((y, m))

        first_y, first_m = months_list[0]
        start_6m = now.replace(year=first_y, month=first_m, day=1, hour=0, minute=0, second=0, microsecond=0)
        monthly_rows = (
            Payment.objects.filter(
                reconciliation_status='RECONCILED',
                status='SUCCESS',
                created_at__gte=start_6m,
            )
            .annotate(month_start=TruncMonth('created_at'))
            .values('month_start')
            .annotate(revenue=Sum('amount'))
        )
        monthly_map = {
            (to_date(row['month_start']).year, to_date(row['month_start']).month): float(row['revenue'] or Decimal('0.00'))
            for row in monthly_rows if row['month_start']
        }

        monthly_series = []
        for y, m in months_list:
            monthly_series.append({
                'month': datetime(y, m, 1).strftime('%b %Y'),
                'revenue': monthly_map.get((y, m), 0.0),
            })

        return Response({
            'daily_series': daily_series,
            'method_distribution': method_dist,
            'weekly_revenue': weekly_series,
            'monthly_revenue': monthly_series,
        })


class AdminPaymentTransactionsView(APIView):
    """
    Search, filter, paginate, sort, and export transactions.
    """
    permission_classes = [IsAdminViewerOrHigher]

    def get(self, request):
        qs = Payment.objects.select_related('order', 'order__user').prefetch_related('audit_logs')

        # Filters
        search = request.query_params.get('search', '').strip()
        if search:
            qs = qs.filter(
                Q(order__order_number__icontains=search) |
                Q(gateway_payment_id__icontains=search) |
                Q(utr_number__icontains=search) |
                Q(settlement_reference__icontains=search) |
                Q(order__user__email__icontains=search) |
                Q(order__user__first_name__icontains=search) |
                Q(order__user__last_name__icontains=search) |
                Q(id__icontains=search)
            )

        provider = request.query_params.get('provider')
        if provider:
            qs = qs.filter(provider=provider)

        status_param = request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)

        settlement_status = request.query_params.get('settlement_status')
        if settlement_status:
            qs = qs.filter(settlement_state=settlement_status)

        reconciliation_status = request.query_params.get('reconciliation_status')
        if reconciliation_status:
            qs = qs.filter(reconciliation_status=reconciliation_status)

        date_from = request.query_params.get('date_from')
        parsed_from, err_resp = _parse_date_param(date_from, 'date_from')
        if err_resp:
            return err_resp
        if parsed_from:
            qs = qs.filter(created_at__date__gte=parsed_from)

        date_to = request.query_params.get('date_to')
        parsed_to, err_resp = _parse_date_param(date_to, 'date_to')
        if err_resp:
            return err_resp
        if parsed_to:
            qs = qs.filter(created_at__date__lte=parsed_to)

        # Sorting
        sort_by = request.query_params.get('sort_by', '-created_at')
        valid_sorts = {'created_at', '-created_at', 'amount', '-amount', 'status', '-status'}
        if sort_by in valid_sorts:
            qs = qs.order_by(sort_by)
        else:
            qs = qs.order_by('-created_at')

        # CSV / Excel Export
        if request.query_params.get('export') == 'csv':
            if not _has_csv_export_permission(request):
                return Response(
                    {'error': 'Forbidden. CSV export requires Payment Admin or Finance Admin privileges.'},
                    status=status.HTTP_403_FORBIDDEN
                )

            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = f'attachment; filename="transactions_{datetime.now().strftime("%Y%m%d_%H%M%S")}.csv"'
            writer = csv.writer(response)
            writer.writerow([
                'Transaction ID',
                'Order ID',
                'Customer Name',
                'Customer Email',
                'Provider',
                'Amount (INR)',
                'Currency',
                'UTR / Reference',
                'Gateway Payment ID',
                'Status',
                'Settlement State',
                'Reconciliation Status',
                'Created At',
                'Updated At'
            ])
            exported_count = 0
            for p in qs[:5000]:
                u = p.order.user
                cust_name = f"{u.first_name} {u.last_name}".strip() or u.email
                writer.writerow([sanitize_csv_cell(cell) for cell in [
                    str(p.id),
                    p.order.order_number,
                    cust_name,
                    u.email,
                    p.provider,
                    str(p.amount),
                    p.currency,
                    p.utr_number or p.settlement_reference,
                    p.gateway_payment_id,
                    p.status,
                    p.settlement_state,
                    p.reconciliation_status,
                    p.created_at.strftime('%Y-%m-%d %H:%M:%S'),
                    p.updated_at.strftime('%Y-%m-%d %H:%M:%S'),
                ]])
                exported_count += 1

            log_admin_action(
                request=request,
                action='EXPORT_CSV',
                target_type='PAYMENT',
                target_id='transactions_csv',
                new_state={
                    'exported_rows': exported_count,
                    'filters': {
                        'search': search,
                        'provider': provider or '',
                        'status': status_param or '',
                        'settlement_status': settlement_status or '',
                        'reconciliation_status': reconciliation_status or '',
                        'date_from': date_from or '',
                        'date_to': date_to or '',
                    },
                },
                reason=f"Exported {exported_count} transaction row(s) to CSV."
            )
            return response

        # Pagination
        try:
            page = max(1, int(request.query_params.get('page', 1)))
            page_size = min(100, max(5, int(request.query_params.get('page_size', 20))))
        except ValueError:
            page, page_size = 1, 20

        total_items = qs.count()
        start = (page - 1) * page_size
        end = start + page_size
        items = qs[start:end]

        serializer = PaymentAdminTransactionSerializer(items, many=True)
        return Response({
            'count': total_items,
            'page': page,
            'page_size': page_size,
            'total_pages': (total_items + page_size - 1) // page_size if page_size else 1,
            'results': serializer.data
        })


class AdminPaymentTransactionDetailView(APIView):
    """
    Detailed transaction view with complete lifecycle events and order item breakdowns.
    """
    permission_classes = [IsAdminViewerOrHigher]

    def get(self, request, pk):
        query = Q(gateway_payment_id=pk) | Q(order__order_number=pk)
        if is_valid_uuid(pk):
            query |= Q(id=pk)

        try:
            payment = Payment.objects.select_related('order', 'order__user').get(query)
        except Payment.DoesNotExist:
            return Response({'error': 'Transaction not found.'}, status=status.HTTP_404_NOT_FOUND)

        serializer = PaymentDetailAdminSerializer(payment)
        return Response(serializer.data)


class AdminWebhookMonitoringView(APIView):
    """
    Displays webhook deliveries, verification stats, duplicate/replay attack flags, and payload details.
    """
    permission_classes = [IsAdminViewerOrHigher]

    def get(self, request):
        qs = WebhookDelivery.objects.all().order_by('-received_at')

        # Filters
        event = request.query_params.get('event')
        if event:
            qs = qs.filter(event=event)

        signature_verified = request.query_params.get('signature_verified')
        if signature_verified is not None:
            val = signature_verified.lower() in ('true', '1')
            qs = qs.filter(signature_verified=val)

        processed = request.query_params.get('processed')
        if processed is not None:
            val = processed.lower() in ('true', '1')
            qs = qs.filter(processed=val)

        search = request.query_params.get('search', '').strip()
        if search:
            qs = qs.filter(
                Q(delivery_id__icontains=search) |
                Q(order_id__icontains=search) |
                Q(payment_id__icontains=search) |
                Q(event__icontains=search)
            )

        # Overview statistics
        total = WebhookDelivery.objects.count()
        verified = WebhookDelivery.objects.filter(signature_verified=True).count()
        unverified = WebhookDelivery.objects.filter(signature_verified=False).count()
        failed_or_error = WebhookDelivery.objects.filter(Q(processed=False) | ~Q(error_message='')).count()

        # Pagination
        try:
            page = max(1, int(request.query_params.get('page', 1)))
            page_size = min(100, max(5, int(request.query_params.get('page_size', 25))))
        except ValueError:
            page, page_size = 1, 25

        total_count = qs.count()
        items = qs[(page - 1) * page_size: page * page_size]

        return Response({
            'metrics': {
                'total_webhooks': total,
                'verified_webhooks': verified,
                'unverified_webhooks': unverified,
                'failed_events': failed_or_error,
            },
            'count': total_count,
            'page': page,
            'page_size': page_size,
            'total_pages': (total_count + page_size - 1) // page_size if page_size else 1,
            'results': WebhookAdminSerializer(items, many=True).data,
        })


class AdminWebhookRetryView(APIView):
    """
    Idempotently and safely retries a webhook delivery.
    Does NOT bypass signature validation or re-execute already completed transactions without validation.
    """
    permission_classes = [IsPaymentAdminOrHigher]

    def post(self, request, pk):
        query = Q(delivery_id=pk)
        if is_valid_uuid(pk):
            query |= Q(id=pk)

        try:
            webhook = WebhookDelivery.objects.get(query)
        except WebhookDelivery.DoesNotExist:
            return Response({'error': 'Webhook delivery record not found.'}, status=status.HTTP_404_NOT_FOUND)

        if not webhook.signature_verified:
            return Response(
                {'error': 'Cannot retry a webhook that failed cryptographic signature verification.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Re-apply payload safely
        payload = webhook.payload
        order_id = webhook.order_id or payload.get('orderId')
        event = webhook.event or payload.get('event')
        settlement_state = payload.get('settlementState', 'UNSETTLED')
        utr = payload.get('utr', '')

        with transaction.atomic():
            webhook = WebhookDelivery.objects.select_for_update().get(id=webhook.id)
            order = Order.objects.select_for_update().filter(order_number=order_id).first()
            if not order:
                webhook.error_message = f"Order {order_id} not found."
                webhook.retry_count += 1
                webhook.save()
                return Response({'error': f"Associated order '{order_id}' not found."}, status=status.HTTP_404_NOT_FOUND)

            payment = Payment.objects.select_for_update().filter(order=order).first()
            if not payment:
                payment = Payment.objects.create(
                    order=order,
                    provider='YOUPI_UPI',
                    amount=order.total_amount,
                    currency='INR',
                    status='INITIATED'
                )

            # Amount and paymentId verification to detect tampering
            payment_id = payload.get('paymentId')
            payload_amount = payload.get('amount')
            has_tampering, tamper_reason = verify_gateway_amount_and_payment_id(
                payment,
                order,
                payment_id,
                payload_amount,
                require_payment_id=True,
            )

            if has_tampering:
                payment.status = 'FAILED'
                payment.settlement_state = 'TAMPERING_DETECTED'
                payment.reconciliation_status = 'FAILED'
                payment.failure_reason = tamper_reason
                payment.save()
                payment.log_audit(
                    action='TAMPERING_DETECTED',
                    to_status='FAILED',
                    actor=request.user.email,
                    notes=f"Retry tampering detected: {tamper_reason}"
                )
                webhook.error_message = tamper_reason
                webhook.save()
                return Response({'error': 'Tampering detected', 'detail': tamper_reason}, status=status.HTTP_400_BAD_REQUEST)

            # Terminal state guard: block all transitions once payment is SUCCESS or REFUNDED
            if payment.status in TERMINAL_PAYMENT_STATUSES:
                webhook.retry_count += 1
                webhook.processed = True
                webhook.save()
                return Response({
                    'message': f"Payment is already in terminal state '{payment.status}'. Event '{event}' ignored.",
                    'status': payment.status
                }, status=status.HTTP_200_OK)

            # Reconcile if settlementState == RECONCILED
            if event == 'RECONCILED' and settlement_state == 'RECONCILED':
                outcome = apply_reconciled_settlement(
                    payment,
                    order,
                    utr=utr,
                    actor=request.user.email,
                    audit_action='WEBHOOK_RETRY_RECONCILED',
                    audit_notes=f"Processed via safe admin webhook retry. Delivery: {webhook.delivery_id}",
                    verify_webhook=True,
                )
                if outcome == 'MANUAL_REVIEW':
                    webhook.retry_count += 1
                    webhook.processed = True
                    webhook.save()
                    return Response({
                        'message': 'Order is cancelled/refunded. Payment flagged for manual review.',
                        'payment_status': payment.status
                    }, status=status.HTTP_200_OK)

            webhook.retry_count += 1
            webhook.processed = True
            webhook.error_message = ''
            webhook.save()

            log_admin_action(
                request=request,
                action='WEBHOOK_RETRY',
                target_type='WEBHOOK',
                target_id=webhook.delivery_id,
                new_state={'retry_count': webhook.retry_count, 'order_id': order_id, 'event': event},
                reason=request.data.get('reason', 'Admin initiated safe retry.')
            )

        return Response({
            'success': True,
            'message': f"Webhook delivery {webhook.delivery_id} reprocessed successfully.",
            'retry_count': webhook.retry_count,
            'processed': webhook.processed,
        })


class AdminPaymentReconciliationView(APIView):
    """
    Reconciliation overview displaying observed vs settled payments and discrepancies.
    States: MATCHED, UNMATCHED, AMOUNT_MISMATCH, DUPLICATE, PENDING, MANUAL_REVIEW.
    """
    permission_classes = [IsAdminViewerOrHigher]

    def get(self, request):
        now = timezone.now()
        yesterday = now - timedelta(hours=24)

        # Categorized queries
        matched = Payment.objects.filter(reconciliation_status='RECONCILED', status='SUCCESS')
        observed = Payment.objects.filter(
            Q(status='OBSERVED_SUCCESS') | Q(reconciliation_status='PENDING_BANK_RECONCILIATION')
        )
        amount_mismatch = Payment.objects.filter(
            Q(settlement_state='TAMPERING_DETECTED') | Q(settlement_state='AMOUNT_MISMATCH')
        )
        manual_review = Payment.objects.filter(
            Q(reconciliation_status='MANUAL_REVIEW') | Q(settlement_state='MANUAL_REVIEW')
        )
        pending_reconcile = Payment.objects.filter(
            reconciliation_status='PENDING', status__in=['INITIATED', 'PENDING_VERIFICATION']
        )
        unmatched_stale = Payment.objects.filter(
            reconciliation_status__in=['PENDING', 'PENDING_BANK_RECONCILIATION'],
            created_at__lte=yesterday
        )

        # Check duplicates by UTR
        duplicate_utrs = Payment.objects.exclude(utr_number='').values('utr_number').annotate(
            c=Count('id')
        ).filter(c__gt=1)
        dup_utr_list = [d['utr_number'] for d in duplicate_utrs]
        duplicates = Payment.objects.filter(utr_number__in=dup_utr_list)

        # Filter option
        tab = request.query_params.get('tab', 'all')
        if tab == 'observed':
            items = observed
        elif tab == 'mismatches':
            items = amount_mismatch
        elif tab == 'manual_review':
            items = manual_review
        elif tab == 'unmatched':
            items = unmatched_stale
        elif tab == 'duplicates':
            items = duplicates
        elif tab == 'matched':
            items = matched
        else:
            items = Payment.objects.filter(
                Q(reconciliation_status__in=['MANUAL_REVIEW', 'PENDING_BANK_RECONCILIATION', 'FAILED']) |
                Q(settlement_state__in=['TAMPERING_DETECTED', 'AMOUNT_MISMATCH', 'NOT_RECONCILED'])
            )

        items = items.select_related('order', 'order__user').order_by('-created_at')[:50]

        return Response({
            'summary': {
                'matched_count': matched.count(),
                'observed_count': observed.count(),
                'mismatch_count': amount_mismatch.count(),
                'manual_review_count': manual_review.count(),
                'unmatched_stale_count': unmatched_stale.count(),
                'duplicate_count': duplicates.count(),
                'pending_count': pending_reconcile.count(),
            },
            'items': PaymentAdminTransactionSerializer(items, many=True).data,
        })


class AdminManualReconcileActionView(APIView):
    """
    Allows authorized administrators (SUPER_ADMIN, PAYMENT_ADMIN, FINANCE_ADMIN)
    to reconcile a payment after independent bank settlement statement verification.
    """
    permission_classes = [CanPerformManualReconciliation]

    def post(self, request, pk):
        if not check_admin_password_confirmation(request):
            return Response({'error': 'Fresh password confirmation required for this administrative action.'}, status=status.HTTP_403_FORBIDDEN)

        serializer = ReconciliationActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        new_status = serializer.validated_data['status']
        settlement_ref = serializer.validated_data.get('settlement_reference', '').strip()
        notes = serializer.validated_data.get('notes', '').strip()

        query = Q(gateway_payment_id=pk)
        if is_valid_uuid(pk):
            query |= Q(id=pk)

        try:
            payment_ref = Payment.objects.values('id', 'order_id').get(query)
        except Payment.DoesNotExist:
            return Response({'error': 'Payment record not found.'}, status=status.HTTP_404_NOT_FOUND)

        if not payment_ref.get('order_id'):
            return Response({'error': 'Payment has no associated order.'}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            try:
                order = Order.objects.select_for_update(of=('self',)).get(id=payment_ref['order_id'])
            except Order.DoesNotExist:
                return Response({'error': 'Associated order record not found.'}, status=status.HTTP_404_NOT_FOUND)

            try:
                payment = Payment.objects.select_for_update(of=('self',)).get(id=payment_ref['id'])
            except Payment.DoesNotExist:
                return Response({'error': 'Payment record not found.'}, status=status.HTTP_404_NOT_FOUND)
            prev_state = {
                'status': payment.status,
                'settlement_state': payment.settlement_state,
                'reconciliation_status': payment.reconciliation_status,
                'utr_number': payment.utr_number,
            }

            if new_status == 'RECONCILED':
                # Refuse if payment is REFUNDED or order is Cancelled/Refunded
                if (payment.status == 'REFUNDED' or
                        order.status in ('Cancelled', 'Refunded') or
                        order.payment_status == 'Refunded'):
                    return Response(
                        {'error': 'Cannot reconcile payment for a cancelled or refunded order/payment.'},
                        status=status.HTTP_409_CONFLICT
                    )

                payment.status = 'SUCCESS'
                payment.settlement_state = 'RECONCILED'
                payment.reconciliation_status = 'RECONCILED'
                payment.settlement_reference = settlement_ref
                payment.reconciled_at = timezone.now()
                payment.reconciled_by = request.user
                payment.reconciliation_notes = notes
                if settlement_ref:
                    payment.utr_number = settlement_ref
                payment.save()

                if order.status == 'Pending':
                    order.transition_to('Confirmed')
                order.payment_status = 'Paid'
                order.save()

                payment.log_audit(
                    action='MANUAL_RECONCILIATION_CONFIRMED',
                    from_status=prev_state['status'],
                    to_status='SUCCESS',
                    actor=request.user.email,
                    notes=f"Reconciled by admin with Bank Reference: {settlement_ref}. Notes: {notes}"
                )
            elif new_status == 'MANUAL_REVIEW':
                payment.reconciliation_status = 'MANUAL_REVIEW'
                payment.settlement_state = 'MANUAL_REVIEW'
                payment.reconciliation_notes = notes
                payment.save()

                payment.log_audit(
                    action='FLAGGED_MANUAL_REVIEW',
                    from_status=prev_state['status'],
                    to_status=payment.status,
                    actor=request.user.email,
                    notes=notes
                )
            elif new_status == 'FAILED':
                if payment.status in ('SUCCESS', 'REFUNDED'):
                    return Response(
                        {'error': f"Cannot mark a {payment.status} payment as FAILED."},
                        status=status.HTTP_409_CONFLICT
                    )
                payment.reconciliation_status = 'FAILED'
                payment.settlement_state = 'FAILED'
                payment.reconciliation_notes = notes
                payment.save()

                payment.log_audit(
                    action='RECONCILIATION_FAILED',
                    from_status=prev_state['status'],
                    to_status=payment.status,
                    actor=request.user.email,
                    notes=notes
                )

            log_admin_action(
                request=request,
                action=f"RECONCILE_{new_status}",
                target_type='PAYMENT',
                target_id=payment.id,
                prev_state=prev_state,
                new_state={
                    'status': payment.status,
                    'settlement_state': payment.settlement_state,
                    'reconciliation_status': payment.reconciliation_status,
                    'settlement_reference': settlement_ref,
                },
                reason=notes or f"Manual reconciliation transition to {new_status}"
            )

        return Response({
            'success': True,
            'message': f"Payment reconciliation updated to {new_status}.",
            'payment': PaymentAdminTransactionSerializer(payment).data,
        })


class AdminCustomerPaymentsView(APIView):
    """
    Displays customers with payment metrics: total transactions, reconciled spending, last payment date.
    """
    permission_classes = [IsAdminViewerOrHigher]

    def get(self, request):
        search = request.query_params.get('search', '').strip()

        users_qs = User.objects.filter(orders__isnull=False)
        if search:
            users_qs = users_qs.filter(
                Q(email__icontains=search) |
                Q(first_name__icontains=search) |
                Q(last_name__icontains=search)
            )

        annotated_users = (
            users_qs.annotate(
                total_transactions=Count('orders__payment', distinct=True),
                total_reconciled_payments=Count(
                    'orders__payment',
                    filter=Q(
                        orders__payment__reconciliation_status='RECONCILED',
                        orders__payment__status='SUCCESS',
                    ),
                    distinct=True,
                ),
                failed_payments=Count(
                    'orders__payment',
                    filter=Q(orders__payment__status='FAILED'),
                    distinct=True,
                ),
                total_reconciled_spending=Sum(
                    'orders__payment__amount',
                    filter=Q(
                        orders__payment__reconciliation_status='RECONCILED',
                        orders__payment__status='SUCCESS',
                    ),
                ),
                last_payment_date=Max('orders__payment__created_at'),
            )
            .order_by('-last_payment_date', 'id')[:100]
        )

        customers = []
        for user in annotated_users:
            full_name = user.get_full_name().strip() or user.email
            total_spend = user.total_reconciled_spending or Decimal('0.00')
            last_dt = user.last_payment_date
            customers.append({
                'customer_id': str(user.id),
                'id': str(user.id),
                'customer_name': full_name,
                'name': full_name,
                'email': user.email,
                'phone': getattr(user, 'phone', ''),
                'total_transactions': user.total_transactions,
                'total_reconciled_payments': user.total_reconciled_payments,
                'failed_payments': user.failed_payments,
                'total_reconciled_spending': str(total_spend),
                'last_payment_date': last_dt.isoformat() if last_dt else None,
            })

        return Response({'results': customers, 'count': len(customers)})


class AdminCustomerPaymentDetailView(APIView):
    """
    Returns full transaction and order history for a specific customer.
    """
    permission_classes = [IsAdminViewerOrHigher]

    def get(self, request, pk):
        query = Q(email=pk)
        if is_valid_uuid(pk):
            query |= Q(id=pk)

        try:
            user = User.objects.get(query)
        except User.DoesNotExist:
            return Response({'error': 'Customer not found.'}, status=status.HTTP_404_NOT_FOUND)

        payments = Payment.objects.filter(order__user=user).select_related('order').order_by('-created_at')
        orders = Order.objects.filter(user=user).order_by('-created_at')

        full_name = user.get_full_name().strip() or user.email
        return Response({
            'customer': {
                'id': str(user.id),
                'customer_id': str(user.id),
                'name': full_name,
                'customer_name': full_name,
                'email': user.email,
                'phone': getattr(user, 'phone', ''),
            },
            'transactions': PaymentAdminTransactionSerializer(payments, many=True).data,
            'orders_count': orders.count(),
        })


class AdminRefundsView(APIView):
    """
    Manages refund requests and records.
    Provides manual reconciliation workflow with audit trails.
    """
    permission_classes = [IsAdminViewerOrHigher]

    def get_permissions(self):
        if self.request.method == 'POST':
            return [CanManageRefunds()]
        return [IsAdminViewerOrHigher()]

    def get(self, request):
        qs = RefundRecord.objects.select_related('payment', 'order', 'order__user', 'requested_by', 'approved_by').order_by('-created_at')

        status_param = request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)

        search = request.query_params.get('search', '').strip()
        if search:
            qs = qs.filter(
                Q(order__order_number__icontains=search) |
                Q(refund_reference__icontains=search) |
                Q(reason__icontains=search) |
                Q(order__user__email__icontains=search)
            )

        serializer = RefundRecordSerializer(qs[:100], many=True)
        return Response({
            'count': qs.count(),
            'results': serializer.data
        })

    def post(self, request):
        serializer = RefundCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        payment_id = serializer.validated_data['payment_id']
        amount = serializer.validated_data['amount']
        reason = serializer.validated_data['reason']

        with transaction.atomic():
            query = Q(gateway_payment_id=payment_id)
            if is_valid_uuid(payment_id):
                query |= Q(id=payment_id)

            try:
                payment = Payment.objects.select_for_update(of=('self',)).get(query)
            except Payment.DoesNotExist:
                return Response({'error': 'Payment not found.'}, status=status.HTTP_404_NOT_FOUND)

            if payment.status != 'SUCCESS' or payment.settlement_state != 'RECONCILED':
                return Response(
                    {'error': 'Refunds can only be requested for settled, successful payments.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Check existing refunds to prevent over-refunding (exclude REJECTED and FAILED disbursements)
            prior_refunds = payment.refund_records.exclude(status__in=['REJECTED', 'FAILED']).aggregate(
                s=Sum('amount')
            )['s'] or Decimal('0.00')

            if prior_refunds + amount > payment.amount:
                return Response(
                    {'error': f"Total refunds (₹{prior_refunds + amount}) cannot exceed original payment amount (₹{payment.amount})."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            refund = RefundRecord.objects.create(
                payment=payment,
                order=payment.order,
                amount=amount,
                reason=reason,
                status='REQUESTED',
                requested_by=request.user,
            )

            log_admin_action(
                request=request,
                action='REFUND_REQUESTED',
                target_type='REFUND',
                target_id=refund.id,
                new_state={'amount': str(amount), 'status': 'REQUESTED', 'order': payment.order.order_number},
                reason=reason
            )

        return Response(RefundRecordSerializer(refund).data, status=status.HTTP_201_CREATED)


class AdminRefundActionView(APIView):
    """
    Executes refund status transitions (APPROVE, REJECT, PROCESS, COMPLETE).
    """
    permission_classes = [CanManageRefunds]

    def post(self, request, pk):
        serializer = RefundActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        action = serializer.validated_data['action']
        refund_ref = serializer.validated_data.get('refund_reference', '').strip()
        review_notes = serializer.validated_data.get('review_notes', '').strip()

        if action in ('APPROVE', 'COMPLETE'):
            if not check_admin_password_confirmation(request):
                return Response({'error': 'Fresh password confirmation required for this administrative action.'}, status=status.HTTP_403_FORBIDDEN)

        if not is_valid_uuid(pk):
            return Response({'error': 'Refund record not found.'}, status=status.HTTP_404_NOT_FOUND)

        try:
            refund_ids = RefundRecord.objects.values('id', 'order_id', 'payment_id').get(id=pk)
        except RefundRecord.DoesNotExist:
            return Response({'error': 'Refund record not found.'}, status=status.HTTP_404_NOT_FOUND)

        with transaction.atomic():
            order = Order.objects.select_for_update(of=('self',)).get(id=refund_ids['order_id'])
            payment = Payment.objects.select_for_update(of=('self',)).get(id=refund_ids['payment_id'])
            try:
                refund = RefundRecord.objects.select_for_update(of=('self',)).get(id=refund_ids['id'])
            except RefundRecord.DoesNotExist:
                return Response({'error': 'Refund record not found.'}, status=status.HTTP_404_NOT_FOUND)
            refund.order = order
            refund.payment = payment

            prev_status = refund.status

            # Explicit transition table enforcement
            ALLOWED_TRANSITIONS = {
                'REQUESTED': ['APPROVED', 'REJECTED'],
                'APPROVED': ['PROCESSING'],
                'PROCESSING': ['COMPLETED'],
            }
            ACTION_TARGET_MAP = {
                'APPROVE': 'APPROVED',
                'REJECT': 'REJECTED',
                'PROCESS': 'PROCESSING',
                'COMPLETE': 'COMPLETED',
            }

            target_status = ACTION_TARGET_MAP.get(action)
            if not target_status or target_status not in ALLOWED_TRANSITIONS.get(prev_status, []):
                return Response(
                    {'error': f"Invalid refund state transition: cannot transition from '{prev_status}' to '{target_status}'."},
                    status=status.HTTP_409_CONFLICT
                )

            if action == 'APPROVE':
                # Dual-approval enforcement: approved_by must differ from requested_by
                if refund.requested_by and refund.requested_by == request.user:
                    return Response(
                        {'error': 'Approval must be performed by a different administrator than the requester.'},
                        status=status.HTTP_409_CONFLICT
                    )
                refund.status = 'APPROVED'
                refund.approved_by = request.user
            elif action == 'PROCESS':
                refund.status = 'PROCESSING'
            elif action == 'REJECT':
                refund.status = 'REJECTED'
            elif action == 'COMPLETE':
                # Completing requires prior approval
                if not refund.approved_by:
                    return Response(
                        {'error': 'Refund cannot be completed without prior approval.'},
                        status=status.HTTP_409_CONFLICT
                    )
                refund.status = 'COMPLETED'
                refund.refund_reference = refund_ref

                # Update payment & order state if full refund (never double-count current refund)
                total_completed = refund.payment.refund_records.filter(status='COMPLETED').exclude(id=refund.id).aggregate(
                    s=Sum('amount')
                )['s'] or Decimal('0.00')

                if total_completed + refund.amount >= refund.payment.amount:
                    refund.payment.status = 'REFUNDED'
                    refund.payment.save()
                    if refund.order.status == 'Cancelled':
                        refund.order.payment_status = 'Refunded'
                        refund.order.save()
                    elif refund.order.status != 'Refunded':
                        refund.order.transition_to('Refunded')
                        refund.order.payment_status = 'Refunded'
                        refund.order.save()
                    else:
                        refund.order.payment_status = 'Refunded'
                        refund.order.save()

            if review_notes:
                refund.review_notes = f"{refund.review_notes}\n[{action}] {review_notes}".strip()
            refund.save()

            log_admin_action(
                request=request,
                action=f"REFUND_{action}",
                target_type='REFUND',
                target_id=refund.id,
                prev_state={'status': prev_status},
                new_state={'status': refund.status, 'reference': refund.refund_reference},
                reason=review_notes or f"Admin performed {action}"
            )

        return Response(RefundRecordSerializer(refund).data)


def ensure_default_upi_account():
    """Idempotently seeds the initial Jyoti Engineering default UPI account if none exists."""
    if GatewayAccountConfig.objects.exists():
        return None
    default_vpa = getattr(settings, 'YOUPI_DEFAULT_VPA', 'jyotiengineering@icici')
    default_name = 'Jyoti Engineering Works Primary UPI'
    account, _ = GatewayAccountConfig.objects.get_or_create(
        account_identifier=default_vpa,
        defaults={
            'account_name': default_name,
            'bank_name': 'ICICI Bank Corporate',
            'provider_type': 'UPI_DIRECT',
            'is_active': True,
            'is_primary': True,
            'qr_data_string': f"upi://pay?{urlencode({'pa': default_vpa, 'pn': 'Jyoti Engineering Works', 'cu': 'INR'})}",
            'connectivity_status': 'CONFIGURED',
        }
    )
    return account


class AdminUpiQrView(APIView):
    """
    Manages UPI payment accounts and QR configurations.
    Probes YouPI-PG gateway endpoints and stores authorized accounts.
    """
    def get_permissions(self):
        if self.request.method in ('POST', 'PATCH', 'DELETE'):
            return [CanManageGatewayConfig()]
        return [IsAdminViewerOrHigher()]

    def get(self, request):
        configs = GatewayAccountConfig.objects.all()

        return Response({
            'accounts': GatewayAccountConfigSerializer(configs, many=True).data,
            'gateway_base_url': getattr(settings, 'YOUPI_BASE_URL', 'http://localhost:6100'),
            'checkout_portal_url': getattr(settings, 'YOUPI_CHECKOUT_URL', 'http://localhost:7000'),
        })

    def post(self, request):
        if not check_admin_password_confirmation(request):
            return Response({'error': 'Fresh password confirmation required for this administrative action.'}, status=status.HTTP_403_FORBIDDEN)

        account_id = request.data.get('account_identifier', '').strip()
        account_name = request.data.get('account_name', '').strip()
        bank_name = request.data.get('bank_name', '').strip()
        is_primary = bool(request.data.get('is_primary', False))

        if not account_id or not account_name:
            return Response({'error': 'Account identifier (VPA) and Account Name are required.'}, status=status.HTTP_400_BAD_REQUEST)

        if not UPI_VPA_REGEX.fullmatch(account_id):
            return Response({'error': 'Invalid UPI VPA format. Expected format: handle@bank.'}, status=status.HTTP_400_BAD_REQUEST)

        qr_data_string = f"upi://pay?{urlencode({'pa': account_id, 'pn': account_name, 'cu': 'INR'})}"

        try:
            with transaction.atomic():
                if is_primary:
                    GatewayAccountConfig.objects.filter(is_primary=True).update(is_primary=False)

                account = GatewayAccountConfig.objects.create(
                    account_identifier=account_id,
                    account_name=account_name,
                    bank_name=bank_name,
                    is_active=True,
                    is_primary=is_primary,
                    qr_data_string=qr_data_string,
                    connectivity_status='ACTIVE'
                )

                log_admin_action(
                    request=request,
                    action='CREATE_UPI_ACCOUNT',
                    target_type='GATEWAY_CONFIG',
                    target_id=account.id,
                    new_state={'identifier': account_id, 'name': account_name},
                    reason='Created new UPI Account.'
                )
        except IntegrityError:
            return Response(
                {'error': f"A UPI account with identifier '{account_id}' already exists."},
                status=status.HTTP_409_CONFLICT
            )

        return Response(GatewayAccountConfigSerializer(account).data, status=status.HTTP_201_CREATED)

    def patch(self, request, pk):
        if not check_admin_password_confirmation(request):
            return Response({'error': 'Fresh password confirmation required for this administrative action.'}, status=status.HTTP_403_FORBIDDEN)

        if not is_valid_uuid(pk):
            return Response({'error': 'Account config not found.'}, status=status.HTTP_404_NOT_FOUND)

        try:
            account = GatewayAccountConfig.objects.get(id=pk)
        except GatewayAccountConfig.DoesNotExist:
            return Response({'error': 'Account config not found.'}, status=status.HTTP_404_NOT_FOUND)

        is_active = request.data.get('is_active')
        if is_active is not None:
            account.is_active = bool(is_active)
        is_primary = request.data.get('is_primary')
        if is_primary is not None and bool(is_primary):
            GatewayAccountConfig.objects.exclude(id=account.id).update(is_primary=False)
            account.is_primary = True

        account.save()
        log_admin_action(
            request=request,
            action='TOGGLE_UPI_ACCOUNT',
            target_type='GATEWAY_CONFIG',
            target_id=account.id,
            new_state={'is_active': account.is_active, 'is_primary': account.is_primary},
            reason=f"Updated status for {account.account_identifier}"
        )
        return Response(GatewayAccountConfigSerializer(account).data)


class AdminUpiQrTestConnectivityView(APIView):
    """
    Tests network reachability of a configured UPI account or the gateway's UPI receiver.
    """
    permission_classes = [CanManageGatewayConfig]

    def post(self, request, pk=None):
        client = YouPIClient()
        gw_health = client.check_gateway_health()

        if pk:
            try:
                acc = GatewayAccountConfig.objects.get(id=pk)
                acc.last_tested_at = timezone.now()
                acc.connectivity_status = 'REACHABLE' if gw_health['status'] in ('HEALTHY', 'DEGRADED') else 'UNREACHABLE'
                acc.save()
            except GatewayAccountConfig.DoesNotExist:
                pass

        return Response({
            'status': gw_health['status'],
            'gateway_health': gw_health,
            'tested_at': timezone.now().isoformat(),
            'message': 'UPI Gateway receiver probe concluded.'
        })


class AdminReportsView(APIView):
    """
    Generates structured financial and payment reports.
    Supports CSV and formatted JSON export.
    """
    permission_classes = [IsAdminViewerOrHigher]

    def get(self, request):
        report_type = request.query_params.get('type', 'daily')
        if report_type not in ALLOWED_REPORT_TYPES:
            return Response(
                {'error': f"Invalid report type '{report_type}'. Allowed values: {sorted(ALLOWED_REPORT_TYPES)}."},
                status=status.HTTP_400_BAD_REQUEST
            )

        date_from = request.query_params.get('date_from')
        date_to = request.query_params.get('date_to')
        export_csv = request.query_params.get('export') == 'csv'

        if export_csv and not _has_csv_export_permission(request):
            return Response(
                {'error': 'Forbidden. CSV export requires Payment Admin or Finance Admin privileges.'},
                status=status.HTTP_403_FORBIDDEN
            )

        parsed_from, err_resp = _parse_date_param(date_from, 'date_from')
        if err_resp:
            return err_resp
        parsed_to, err_resp = _parse_date_param(date_to, 'date_to')
        if err_resp:
            return err_resp

        qs = Payment.objects.select_related('order', 'order__user')

        if parsed_from:
            qs = qs.filter(created_at__date__gte=parsed_from)
        if parsed_to:
            qs = qs.filter(created_at__date__lte=parsed_to)

        if report_type == 'failed':
            qs = qs.filter(status='FAILED')
        elif report_type == 'reconciliation':
            qs = qs.filter(reconciliation_status__in=['RECONCILED', 'MANUAL_REVIEW', 'FAILED'])
        elif report_type == 'cod':
            qs = qs.filter(provider='COD')
        elif report_type == 'refund':
            refund_qs = RefundRecord.objects.select_related('order', 'payment', 'order__user')
            if parsed_from:
                refund_qs = refund_qs.filter(created_at__date__gte=parsed_from)
            if parsed_to:
                refund_qs = refund_qs.filter(created_at__date__lte=parsed_to)

            if export_csv:
                response = HttpResponse(content_type='text/csv')
                response['Content-Disposition'] = 'attachment; filename="refund_report.csv"'
                w = csv.writer(response)
                w.writerow(['Refund ID', 'Order Number', 'Customer Email', 'Amount', 'Status', 'Reference', 'Reason', 'Date'])
                exported_count = 0
                for r in refund_qs:
                    w.writerow([sanitize_csv_cell(cell) for cell in [
                        str(r.id),
                        r.order.order_number,
                        r.order.user.email,
                        str(r.amount),
                        r.status,
                        r.refund_reference,
                        r.reason,
                        r.created_at,
                    ]])
                    exported_count += 1
                log_admin_action(
                    request=request,
                    action='EXPORT_CSV',
                    target_type='REPORT',
                    target_id='refund_report',
                    new_state={
                        'exported_rows': exported_count,
                        'filters': {
                            'type': report_type,
                            'date_from': date_from or '',
                            'date_to': date_to or '',
                        },
                    },
                    reason=f"Exported {exported_count} refund report row(s) to CSV."
                )
                return response

            return Response({
                'report_type': 'refund',
                'count': refund_qs.count(),
                'total_amount': str(refund_qs.filter(status='COMPLETED').aggregate(s=Sum('amount'))['s'] or '0.00'),
                'records': RefundRecordSerializer(refund_qs[:200], many=True).data
            })

        # Calculations
        total_tx = qs.count()
        reconciled_qs = qs.filter(reconciliation_status='RECONCILED', status='SUCCESS')
        reconciled_vol = reconciled_qs.aggregate(s=Sum('amount'))['s'] or Decimal('0.00')
        failed_count = qs.filter(status='FAILED').count()
        cod_count = qs.filter(provider='COD').count()

        if export_csv:
            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = f'attachment; filename="{report_type}_report.csv"'
            w = csv.writer(response)
            w.writerow(['Transaction ID', 'Order Number', 'Customer Email', 'Amount', 'Provider', 'Status', 'Reconciliation', 'Reference', 'Date'])
            exported_count = 0
            for p in qs[:2000]:
                w.writerow([sanitize_csv_cell(cell) for cell in [
                    str(p.id),
                    p.order.order_number,
                    p.order.user.email,
                    str(p.amount),
                    p.provider,
                    p.status,
                    p.reconciliation_status,
                    p.utr_number or p.settlement_reference,
                    p.created_at.strftime('%Y-%m-%d %H:%M:%S'),
                ]])
                exported_count += 1
            log_admin_action(
                request=request,
                action='EXPORT_CSV',
                target_type='REPORT',
                target_id=f'{report_type}_report',
                new_state={
                    'exported_rows': exported_count,
                    'filters': {
                        'type': report_type,
                        'date_from': date_from or '',
                        'date_to': date_to or '',
                    },
                },
                reason=f"Exported {exported_count} {report_type} report row(s) to CSV."
            )
            return response

        return Response({
            'report_type': report_type,
            'summary': {
                'total_transactions': total_tx,
                'reconciled_volume': str(reconciled_vol),
                'reconciled_count': reconciled_qs.count(),
                'failed_count': failed_count,
                'cod_count': cod_count,
            },
            'records': PaymentAdminTransactionSerializer(qs[:100], many=True).data
        })


class AdminAuditLogsView(APIView):
    """
    Append-only administrative audit log ledger.
    """
    permission_classes = [IsAdminViewerOrHigher]

    def get(self, request):
        qs = PaymentAdminAuditLog.objects.all().order_by('-timestamp')

        action = request.query_params.get('action')
        if action:
            qs = qs.filter(action__icontains=action)

        target_type = request.query_params.get('target_type')
        if target_type:
            qs = qs.filter(target_resource_type=target_type)

        admin_email = request.query_params.get('admin_email')
        if admin_email:
            qs = qs.filter(admin_email__icontains=admin_email)

        date_from = request.query_params.get('date_from')
        parsed_from, err_resp = _parse_date_param(date_from, 'date_from')
        if err_resp:
            return err_resp
        if parsed_from:
            qs = qs.filter(timestamp__date__gte=parsed_from)

        date_to = request.query_params.get('date_to')
        parsed_to, err_resp = _parse_date_param(date_to, 'date_to')
        if err_resp:
            return err_resp
        if parsed_to:
            qs = qs.filter(timestamp__date__lte=parsed_to)

        try:
            page = max(1, int(request.query_params.get('page', 1)))
            page_size = min(100, max(5, int(request.query_params.get('page_size', 25))))
        except ValueError:
            page, page_size = 1, 25

        total_count = qs.count()
        items = qs[(page - 1) * page_size: page * page_size]

        return Response({
            'count': total_count,
            'page': page,
            'page_size': page_size,
            'results': PaymentAdminAuditLogSerializer(items, many=True).data
        })


class AdminSystemHealthView(APIView):
    """
    Live system health probes for backend, database, gateway API, and checkout portal.
    """
    permission_classes = [IsAdminViewerOrHigher]

    def get(self, request):
        # 1. Database Probe
        db_start = time.time()
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1;")
                cursor.fetchone()
            db_latency = int((time.time() - db_start) * 1000)
            db_status = 'HEALTHY'
            db_engine = connection.settings_dict.get('ENGINE', '').split('.')[-1]
        except Exception as e:
            db_status = 'DOWN'
            db_latency = None
            db_engine = 'Unknown'

        # 2. YouPI Payment API Probe
        client = YouPIClient()
        gw_health = client.check_gateway_health()

        # 3. Checkout Portal Probe
        checkout_health = client.check_checkout_health()

        # 4. Webhook Health
        unprocessed_webhooks = WebhookDelivery.objects.filter(processed=False).count()
        webhook_status = 'HEALTHY' if unprocessed_webhooks < 20 else 'DEGRADED'

        # Overall Status
        overall = 'HEALTHY'
        if db_status == 'DOWN' or gw_health['status'] == 'DOWN':
            overall = 'DEGRADED' if db_status == 'HEALTHY' else 'DOWN'

        return Response({
            'overall_status': overall,
            'timestamp': timezone.now().isoformat(),
            'services': {
                'django_backend': {
                    'status': 'HEALTHY',
                    'version': 'Django 5.2',
                    'uptime_indicator': 'ONLINE'
                },
                'database': {
                    'status': db_status,
                    'engine': db_engine,
                    'latency_ms': db_latency,
                },
                'youpi_payment_api': {
                    'status': gw_health['status'],
                    'endpoint': client.base_url,
                    'latency_ms': gw_health.get('latency_ms'),
                    'error': gw_health.get('error'),
                },
                'youpi_checkout_portal': {
                    'status': checkout_health['status'],
                    'endpoint': client.checkout_url,
                    'latency_ms': checkout_health.get('latency_ms'),
                    'error': checkout_health.get('error'),
                },
                'webhook_pipeline': {
                    'status': webhook_status,
                    'pending_deliveries': unprocessed_webhooks,
                }
            }
        })


class AdminSystemSettingsView(APIView):
    """
    Exposes and updates non-sensitive payment gateway settings with masked credentials.
    """
    permission_classes = [IsAdminViewerOrHigher]

    def get_permissions(self):
        if self.request.method in ('POST', 'PATCH'):
            return [CanManageGatewayConfig()]
        return [IsAdminViewerOrHigher()]

    def get(self, request):
        client = YouPIClient()
        # Mask secrets
        merchant_key = getattr(settings, 'YOUPI_MERCHANT_KEY', '')
        webhook_secret = getattr(settings, 'YOUPI_WEBHOOK_SECRET', '')

        masked_key = ('•' * 16) if merchant_key else ''
        masked_secret = ('•' * 16) if webhook_secret else ''

        return Response({
            'general': {
                'gateway_name': 'YouPI-PG Sovereign UPI Gateway',
                'default_currency': 'INR',
                'payment_expiration_minutes': 15,
                'selling_mode': 'ONLINE_CATALOG_WITH_DIRECT_UPI',
            },
            'api_configuration': {
                'base_url': client.base_url,
                'checkout_url': client.checkout_url,
                'merchant_id': client.merchant_id,
                'masked_merchant_key': masked_key,
                'masked_webhook_secret': masked_secret,
                'webhook_endpoint': '/api/v1/payments/youpipg/webhook/',
                'timeout_seconds': client.timeout,
            },
            'security': {
                'signature_verification_enforced': True,
                'replay_protection_window_seconds': 300,
                'amount_tamper_defense_active': True,
                'session_strict_decimal_math': True,
            },
            'notifications': {
                'notify_on_reconciliation': True,
                'notify_on_tamper_attempt': True,
                'notify_on_gateway_downtime': True,
            },
            'database': {
                'engine': connection.settings_dict.get('ENGINE', '').split('.')[-1],
            }
        })

    def patch(self, request):
        allowed_keys = {'general', 'notifications', 'reason'}
        input_keys = set(request.data.keys())
        if not input_keys.issubset(allowed_keys):
            return Response(
                {'error': f"Disallowed configuration keys provided: {list(input_keys - allowed_keys)}"},
                status=status.HTTP_400_BAD_REQUEST
            )

        return Response(
            {'error': 'Dynamic system settings persistence is not implemented. Configure settings via environment variables.'},
            status=status.HTTP_501_NOT_IMPLEMENTED
        )


class AdminUserManagementView(APIView):
    """
    Manages payment administrator accounts and assigns RBAC roles.
    """
    permission_classes = [IsSuperAdminRole]

    def get(self, request):
        admins = User.objects.filter(is_staff=True).order_by('-created_at')
        return Response({'results': AdminUserSerializer(admins, many=True).data})

    def patch(self, request, pk):
        if not check_admin_password_confirmation(request):
            return Response({'error': 'Fresh password confirmation required for this administrative action.'}, status=status.HTTP_403_FORBIDDEN)

        serializer = AdminUserRoleUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        new_role = serializer.validated_data['role']

        if not is_valid_uuid(pk):
            return Response({'error': 'Admin user not found.'}, status=status.HTTP_404_NOT_FOUND)

        try:
            target_user = User.objects.get(id=pk)
        except User.DoesNotExist:
            return Response({'error': 'Admin user not found.'}, status=status.HTTP_404_NOT_FOUND)

        if target_user == request.user and new_role != 'SUPER_ADMIN':
            return Response({'error': 'You cannot demote your own super administrator account.'}, status=status.HTTP_400_BAD_REQUEST)

        prev_role = target_user.role
        target_user.role = new_role
        target_user.save()

        log_admin_action(
            request=request,
            action='ADMIN_ROLE_UPDATED',
            target_type='USER',
            target_id=target_user.id,
            prev_state={'role': prev_role},
            new_state={'role': new_role},
            reason=request.data.get('reason', f"Role changed to {new_role}")
        )

        return Response(AdminUserSerializer(target_user).data)
