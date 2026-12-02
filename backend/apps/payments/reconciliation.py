from decimal import Decimal
import logging

logger = logging.getLogger('security')

TERMINAL_PAYMENT_STATUSES = ('SUCCESS', 'REFUNDED')
CANCELLED_OR_REFUNDED_ORDER_STATUSES = ('Cancelled', 'Refunded')


def verify_gateway_amount_and_payment_id(payment, order, payload_payment_id, payload_amount, require_payment_id=True):
    """
    Validates gateway paymentId and amount against authoritative DB records.
    Returns (has_tampering: bool, tamper_reason: str).
    """
    if payload_payment_id is not None and str(payload_payment_id).strip():
        clean_pid = str(payload_payment_id).strip()
        if payment.gateway_payment_id and payment.gateway_payment_id != clean_pid:
            return True, f"paymentId mismatch: expected {payment.gateway_payment_id}, got {payload_payment_id}"
    elif require_payment_id:
        return True, "Missing paymentId in webhook payload"

    if payload_amount is None or str(payload_amount).strip() == '':
        return True, "Missing amount in gateway payload"

    try:
        payload_dec = Decimal(str(payload_amount))
        if payload_dec != order.total_amount:
            return True, f"Amount mismatch: expected {order.total_amount}, received {payload_dec}"
    except Exception as exc:
        return True, f"Invalid amount format: {exc}"

    return False, ""


def apply_reconciled_settlement(
    payment,
    order,
    utr='',
    actor='WEBHOOK',
    audit_action='RECONCILED',
    audit_notes='',
    verify_webhook=False,
):
    """
    Shared reconciliation guard for webhook, admin retry, and active poll-sync.
    Caller must hold select_for_update locks on payment and order inside transaction.atomic().
    Returns one of: 'ALREADY_TERMINAL', 'MANUAL_REVIEW', 'RECONCILED'.
    """
    if payment.status in TERMINAL_PAYMENT_STATUSES:
        return 'ALREADY_TERMINAL'

    is_cancelled_or_refunded = (
        order.status in CANCELLED_OR_REFUNDED_ORDER_STATUSES
        or order.payment_status == 'Refunded'
    )
    if is_cancelled_or_refunded:
        payment.status = 'PENDING_VERIFICATION'
        payment.settlement_state = 'MANUAL_REVIEW'
        payment.reconciliation_status = 'MANUAL_REVIEW'
        payment.failure_reason = (
            f"RECONCILED event received for cancelled or refunded order "
            f"(order_status={order.status}, payment_status={order.payment_status})"
        )
        if utr:
            payment.utr_number = utr
            payment.provider_payment_id = utr
        payment.save()
        payment.log_audit(
            action='MANUAL_REVIEW',
            to_status='PENDING_VERIFICATION',
            actor=actor,
            notes=payment.failure_reason,
        )
        return 'MANUAL_REVIEW'

    prev_status = payment.status
    payment.status = 'SUCCESS'
    payment.settlement_state = 'RECONCILED'
    payment.reconciliation_status = 'RECONCILED'
    if verify_webhook:
        payment.webhook_verified = True
    if utr:
        payment.utr_number = utr
        payment.provider_payment_id = utr
    payment.save()

    if order.status == 'Pending':
        order.transition_to('Confirmed')
    order.payment_status = 'Paid'
    order.save()

    payment.log_audit(
        action=audit_action,
        from_status=prev_status,
        to_status='SUCCESS',
        actor=actor,
        notes=audit_notes or f"Reconciled and settled by bank statement. UTR={utr}",
    )
    return 'RECONCILED'
