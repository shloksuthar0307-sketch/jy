import re

def mask_email(email_str: str) -> str:
    """Mask email: e.g. j***@example.com"""
    if not email_str or '@' not in email_str:
        return email_str
    parts = email_str.split('@', 1)
    user_part, domain = parts[0], parts[1]
    if len(user_part) <= 1:
        masked_user = "*"
    else:
        masked_user = f"{user_part[0]}***"
    return f"{masked_user}@{domain}"

def mask_vpa(vpa_str: str) -> str:
    """Mask UPI VPA: e.g. m***@okaxis"""
    return mask_email(vpa_str)

def sanitize_log_text(text: str, max_length: int = 500) -> str:
    """
    Truncates text and masks PII (emails, VPAs, UTRs, phones) in log messages.
    """
    if not text:
        return ""

    s = str(text)
    if len(s) > max_length:
        s = s[:max_length] + "... [truncated]"

    # Mask emails and VPAs (e.g. name@domain.com or name@okaxis)
    s = re.sub(
        r'\b([a-zA-Z0-9_.+-])[a-zA-Z0-9_.+-]*@([a-zA-Z0-9_.-]+\.[a-zA-Z0-9-.]+|[a-zA-Z0-9_-]{2,})\b',
        r'\1***@\2',
        s
    )

    # Mask UTR / RRN (preserve last 4 characters)
    s = re.sub(
        r'(?i)\b(utr|rrn|transaction_id|gateway_payment_id)[":\s=]+(["\']?)([a-zA-Z0-9_-]*?)([a-zA-Z0-9]{4})\2\b',
        r'\1: \2****\4\2',
        s
    )

    # Mask Indian phone numbers
    s = re.sub(
        r'\b(?:\+91[\s-]?)?([6-9]\d{2})\d{4}(\d{3})\b',
        r'\1****\2',
        s
    )

    return s
