# type: ignore
# pyre-ignore-all-errors
import base64
import logging
import os
from email.utils import parseaddr

import requests
from django.core.mail.backends.base import BaseEmailBackend
from django.core.mail.backends.smtp import EmailBackend as SmtpEmailBackend

logger = logging.getLogger(__name__)


class RenderSafeEmailBackend(BaseEmailBackend):
    """
    HTTPS-based Django email backend for platforms like Render Free Tier
    that block outbound SMTP ports (25, 465, 587).
    Priority:
      1. Brevo API (BREVO_API_KEY) — free 300/day, works with Gmail sender addresses
      2. Resend API (RESEND_API_KEY) — free 3000/month
      3. Standard Django SMTP fallback
    """

    def __init__(self, fail_silently=False, **kwargs):
        super().__init__(fail_silently=fail_silently, **kwargs)
        self.brevo_key = (os.getenv("BREVO_API_KEY") or "").strip()
        self.resend_key = (os.getenv("RESEND_API_KEY") or "").strip()

    def send_messages(self, email_messages):
        if not email_messages:
            return 0

        if self.brevo_key:
            return self._send_via_brevo(email_messages)
        if self.resend_key:
            return self._send_via_resend(email_messages)

        smtp_backend = SmtpEmailBackend(fail_silently=self.fail_silently)
        return smtp_backend.send_messages(email_messages)

    def _parse_sender(self, from_email):
        name, addr = parseaddr(from_email or "")
        if not addr:
            addr = (os.getenv("EMAIL_HOST_USER") or "hidayah.support@gmail.com").strip()
        if not name:
            name = "Hidayah International"
        return name, addr

    def _send_via_brevo(self, email_messages):
        sent = 0
        for msg in email_messages:
            try:
                sender_name, sender_email = self._parse_sender(msg.from_email)
                payload = {
                    "sender": {"name": sender_name, "email": sender_email},
                    "to": [{"email": addr} for addr in (msg.to or [])],
                    "subject": msg.subject or "",
                }
                if msg.cc:
                    payload["cc"] = [{"email": addr} for addr in msg.cc]
                if msg.bcc:
                    payload["bcc"] = [{"email": addr} for addr in msg.bcc]

                if getattr(msg, "content_subtype", "plain") == "html":
                    payload["htmlContent"] = msg.body or ""
                else:
                    payload["textContent"] = msg.body or ""

                # Handle HTML alternatives on EmailMultiAlternatives
                for alt_content, alt_type in getattr(msg, "alternatives", []):
                    if alt_type == "text/html":
                        payload["htmlContent"] = alt_content

                # Handle attachments (e.g. Admission Letter PDF)
                if getattr(msg, "attachments", None):
                    attachments_list = []
                    for att in msg.attachments:
                        if isinstance(att, tuple) and len(att) >= 2:
                            fname, content = att[0], att[1]
                            raw_bytes = content.encode("utf-8") if isinstance(content, str) else bytes(content)
                            attachments_list.append({
                                "name": fname,
                                "content": base64.b64encode(raw_bytes).decode("ascii"),
                            })
                    if attachments_list:
                        payload["attachment"] = attachments_list

                resp = requests.post(
                    "https://api.brevo.com/v3/smtp/email",
                    headers={
                        "api-key": self.brevo_key,
                        "Content-Type": "application/json",
                        "Accept": "application/json",
                    },
                    json=payload,
                    timeout=15,
                )
                if resp.ok:
                    sent += 1
                else:
                    logger.error("Brevo email failed (%s): %s", resp.status_code, resp.text)
                    if not self.fail_silently:
                        raise RuntimeError(f"Brevo API error {resp.status_code}: {resp.text}")
            except Exception as exc:
                logger.error("Brevo send exception: %s", exc)
                if not self.fail_silently:
                    raise
        return sent

    def _send_via_resend(self, email_messages):
        sent = 0
        for msg in email_messages:
            try:
                sender_name, sender_email = self._parse_sender(msg.from_email)
                payload = {
                    "from": f"{sender_name} <{sender_email}>",
                    "to": list(msg.to or []),
                    "subject": msg.subject or "",
                }
                if getattr(msg, "content_subtype", "plain") == "html":
                    payload["html"] = msg.body or ""
                else:
                    payload["text"] = msg.body or ""

                for alt_content, alt_type in getattr(msg, "alternatives", []):
                    if alt_type == "text/html":
                        payload["html"] = alt_content

                resp = requests.post(
                    "https://api.resend.com/emails",
                    headers={
                        "Authorization": f"Bearer {self.resend_key}",
                        "Content-Type": "application/json",
                    },
                    json=payload,
                    timeout=15,
                )
                if resp.ok:
                    sent += 1
                else:
                    logger.error("Resend email failed (%s): %s", resp.status_code, resp.text)
                    if not self.fail_silently:
                        raise RuntimeError(f"Resend API error {resp.status_code}: {resp.text}")
            except Exception as exc:
                logger.error("Resend send exception: %s", exc)
                if not self.fail_silently:
                    raise
        return sent
