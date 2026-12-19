from email.message import EmailMessage
import logging
import smtplib

from app.core.config import settings

logger = logging.getLogger("ecosort.email")


def send_email_notification(
    *,
    to_email: str,
    subject: str,
    body_text: str,
) -> bool:
    """
    Send an email via configured SMTP server.
    Returns True if sent, False if SMTP is not configured or delivery failed.
    Never pretends an email was sent when SMTP is unconfigured.
    """
    if not settings.SMTP_CONFIGURED or not settings.SMTP_HOST:
        return False

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.SMTP_FROM
    msg["To"] = to_email
    msg.set_content(body_text)

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            if settings.SMTP_USE_TLS:
                server.starttls()
            if settings.SMTP_USER and settings.SMTP_PASSWORD:
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return True
    except Exception as exc:
        logger.warning("SMTP delivery failed for %s: %s", to_email, exc)
        return False
