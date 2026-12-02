from decimal import Decimal, ROUND_HALF_UP
from django.conf import settings

TWO_PLACES = Decimal('0.01')

def quantize_money(amount) -> Decimal:
    if amount is None:
        return Decimal('0.00')
    if not isinstance(amount, Decimal):
        amount = Decimal(str(amount))
    return amount.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)

def calculate_totals(items) -> dict:
    """
    Central financial calculation authority for Jyoti Engineering.
    Calculates subtotal, GST (18%), shipping, and total payable in Decimal.
    """
    subtotal = Decimal('0.00')
    for item in items:
        price = getattr(item, 'total_price', None)
        if price is None and isinstance(item, dict):
            price = item.get('total_price')
        if price is not None:
            if not isinstance(price, Decimal):
                price = Decimal(str(price))
            subtotal += price

    subtotal = quantize_money(subtotal)
    tax_rate = getattr(settings, 'TAX_RATE', Decimal('0.18'))
    tax_amount = quantize_money(subtotal * tax_rate)

    threshold = getattr(settings, 'FREE_SHIPPING_THRESHOLD', Decimal('15000.00'))
    fee = getattr(settings, 'STANDARD_SHIPPING_FEE', Decimal('750.00'))

    if subtotal >= threshold or subtotal == Decimal('0.00'):
        shipping_amount = Decimal('0.00')
    else:
        shipping_amount = quantize_money(fee)

    total_amount = quantize_money(subtotal + tax_amount + shipping_amount)

    return {
        'subtotal': subtotal,
        'tax_amount': tax_amount,
        'shipping_amount': shipping_amount,
        'total_amount': total_amount,
    }
