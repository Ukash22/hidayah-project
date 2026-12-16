# type: ignore
# pyre-ignore-all-errors
# pylint: skip-file
"""
Paystack Payment Service
Handles payment initialization, verification, and webhook processing
"""
import requests
from django.conf import settings
from decimal import Decimal

class PaystackService:
    BASE_URL = "https://api.paystack.co"
    
    @staticmethod
    def initialize_payment(email, amount, reference, metadata=None, currency="NGN"):
        currency = (currency or "NGN").upper()
        if currency not in ("NGN", "USD"):
            currency = "NGN"
        if currency == "USD" and not getattr(settings, "PAYSTACK_ALLOW_USD", False):
            currency = "NGN"
        print(f"DEBUG: [PaystackService] Init for {email}, Amount: {amount} {currency}, Ref: {reference}")
        """
        Initialize a Paystack payment transaction
        """
        # MOCK MODE CHECK — also falls back to mock if no real key is configured
        secret_key = getattr(settings, 'PAYSTACK_SECRET_KEY', None)
        mock_mode = getattr(settings, 'PAYSTACK_MOCK_MODE', False)

        if mock_mode or not secret_key or secret_key.startswith('sk_test_placeholder'):
            frontend_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
            print(f"MOCK PAYSTACK: Initializing payment for {email} (Ref: {reference})")
            return {
                "success": True,
                "authorization_url": f"{frontend_url}/payment/callback?reference={reference}",
                "access_code": f"mock_access_code_{reference}",
                "reference": reference
            }

        url = f"{PaystackService.BASE_URL}/transaction/initialize"
        
        headers = {
            "Authorization": f"Bearer {settings.PAYSTACK_SECRET_KEY}",
            "Content-Type": "application/json"
        }
        
        # Convert amount to minor unit (kobo for NGN, cents for USD)
        amount_in_kobo = int(Decimal(str(amount)) * 100)
        
        payload = {
            "email": email,
            "amount": amount_in_kobo,
            "currency": currency,
            "reference": reference,
            "callback_url": f"{settings.FRONTEND_URL}/payment/callback",
        }
        
        if metadata:
            payload["metadata"] = metadata
        
        try:
            response = requests.post(url, json=payload, headers=headers, timeout=10)
            try:
                data = response.json()
            except ValueError:
                data = {}

            if response.ok and data.get("status"):
                return {
                    "success": True,
                    "authorization_url": data["data"]["authorization_url"],
                    "access_code": data["data"]["access_code"],
                    "reference": data["data"]["reference"]
                }
            else:
                return {
                    "success": False,
                    "message": data.get("message") or f"Payment initialization failed (HTTP {response.status_code})"
                }
        except requests.exceptions.RequestException as e:
            return {
                "success": False,
                "message": f"Network error: {str(e)}"
            }
    
    @staticmethod
    def verify_payment(reference):
        """
        Verify a payment transaction
        """
        # MOCK MODE CHECK — also falls back to mock if no secret key is configured
        # so local dev never accidentally calls the real Paystack API and gets 400.
        secret_key = getattr(settings, 'PAYSTACK_SECRET_KEY', None)
        mock_mode = getattr(settings, 'PAYSTACK_MOCK_MODE', False)

        if mock_mode or not secret_key or secret_key.startswith('sk_test_placeholder'):
            print(f"MOCK PAYSTACK: Verifying payment {reference} (mock_mode={mock_mode}, has_key={bool(secret_key)})")
            from django.utils import timezone
            return {
                "success": True,
                "verified": True,
                "amount": Decimal("0.00"),  # View substitutes booking.price when amount==0
                "reference": reference,
                "transaction_id": f"mock_trans_{reference}",
                "paid_at": timezone.now().isoformat(),
                "customer_email": "mock@test.com"
            }

        url = f"{PaystackService.BASE_URL}/transaction/verify/{reference}"

        headers = {
            "Authorization": f"Bearer {secret_key}"
        }
        
        try:
            response = requests.get(url, headers=headers, timeout=10)
            response.raise_for_status()
            data = response.json()
            
            if data.get("status") and data.get("data"):
                transaction = data["data"]
                return {
                    "success": True,
                    "verified": transaction["status"] == "success",
                    "amount": Decimal(transaction["amount"]) / 100,  # Convert from kobo/cents
                    "currency": (transaction.get("currency") or "NGN").upper(),
                    "reference": transaction["reference"],
                    "transaction_id": transaction["id"],
                    "paid_at": transaction.get("paid_at"),
                    "customer_email": transaction["customer"]["email"]
                }
            else:
                return {
                    "success": False,
                    "verified": False,
                    "message": data.get("message", "Verification failed")
                }
        except requests.exceptions.RequestException as e:
            return {
                "success": False,
                "verified": False,
                "message": f"Network error: {str(e)}"
            }
    
    @staticmethod
    def process_webhook(payload, signature):
        """
        Process Paystack webhook events
        
        Args:
            payload: Webhook payload
            signature: Paystack signature header
            
        Returns:
            dict with event details
        """
        import hmac
        import hashlib
        
        # Verify webhook signature
        computed_signature = hmac.new(
            settings.PAYSTACK_SECRET_KEY.encode('utf-8'),
            payload.encode('utf-8'),
            hashlib.sha512
        ).hexdigest()
        
        if computed_signature != signature:
            return {
                "success": False,
                "message": "Invalid signature"
            }
        
        import json
        event_data = json.loads(payload)
        
        return {
            "success": True,
            "event": event_data.get("event"),
            "data": event_data.get("data")
        }
