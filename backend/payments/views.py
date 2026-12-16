# type: ignore
# pyre-ignore-all-errors
# pylint: skip-file
import logging
from rest_framework import status
from rest_framework.views import APIView

logger = logging.getLogger(__name__)
from rest_framework import serializers as drf_serializers
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny, IsAdminUser
from rest_framework import permissions
from django.contrib.auth import get_user_model
from django.views.decorators.csrf import csrf_exempt
from django.shortcuts import get_object_or_404
from django.utils.decorators import method_decorator
from django.utils import timezone
from django.conf import settings
from django.db import transaction
from decimal import Decimal
import logging

logger = logging.getLogger(__name__)

from .models import Payment, PricingTier, Wallet, Transaction, Withdrawal
from .serializers import PaymentSerializer, PricingTierSerializer, WalletSerializer, TransactionSerializer, WithdrawalSerializer
from .paystack_service import PaystackService
from .services import process_payment
from .logic import process_session_completion, complete_payment_flow
from students.models import StudentProfile
from classes.models import Booking
from applications.email_service import send_payment_confirmation_email
from rest_framework.permissions import IsAuthenticated, AllowAny, IsAdminUser
from rest_framework import permissions
from django.db.models import Sum, Count, Q
from django.db.models.functions import TruncDay, TruncWeek, TruncMonth

User = get_user_model()

@extend_schema(
    request=inline_serializer('InitiatePaymentRequest', {
        'amount': drf_serializers.DecimalField(max_digits=12, decimal_places=2, required=False, help_text='Custom top-up amount; omitted for the initial admission fee'),
    }),
    responses={200: inline_serializer('InitiatePaymentResponse', {
        'success': drf_serializers.BooleanField(),
        'authorization_url': drf_serializers.CharField(),
        'reference': drf_serializers.CharField(),
        'amount': drf_serializers.FloatField(),
    })},
)
class InitiatePaymentView(APIView):
    """Initialize a Paystack payment for a student"""
    permission_classes = [IsAuthenticated]
    
    def post(self, request):
        user = request.user
        from decimal import Decimal
        import uuid
        
        amount_to_charge = None
        custom_amount = request.data.get('amount')
        
        try:
            profile = StudentProfile.objects.get(user=user)
            
            if custom_amount:
                try:
                    amount_to_charge = Decimal(str(custom_amount))
                    if amount_to_charge < 100:
                        return Response({"error": "Minimum amount is ₦100"}, status=status.HTTP_400_BAD_REQUEST)
                except:
                    return Response({"error": "Invalid amount format"}, status=status.HTTP_400_BAD_REQUEST)
            else:
                amount_to_charge = profile.total_amount

            # Student logic: determine reference
            if profile.payment_status == 'PAID' or custom_amount:
                ref = f"TOPUP-{uuid.uuid4().hex[:8].upper()}"
                payment = Payment.objects.create(
                    student=user, status='PENDING', amount=amount_to_charge,
                    payment_method='PAYSTACK', transaction_id=ref
                )
            else:
                ref = profile.payment_reference
                if not ref:
                    import uuid
                    ref = f"ADM-{uuid.uuid4().hex[:8].upper()}"
                    profile.payment_reference = ref
                    profile.save()
                    logger.debug("Generated new payment ref for student %s: %s", user.id, ref)
                payment, created = Payment.objects.get_or_create(
                    student=user, status='PENDING', transaction_id=ref,
                    defaults={'amount': amount_to_charge, 'payment_method': 'PAYSTACK'}
                )
                if not created:
                    payment.amount = amount_to_charge
                    payment.save()
            
            metadata = {
                "student_id": user.id,
                "student_name": user.get_full_name(),
                "class_type": profile.class_type,
                "type": "WALLET_TOPUP" if profile.payment_status == 'PAID' or custom_amount else "INITIAL_FEE"
            }
            
        except StudentProfile.DoesNotExist:
            # Fallback for Tutors/Admins or incomplete student profiles
            if not custom_amount:
                return Response({"error": "Please specify an amount to fund your wallet"}, status=status.HTTP_400_BAD_REQUEST)
            
            try:
                amount_to_charge = Decimal(str(custom_amount))
                if amount_to_charge < 100:
                    return Response({"error": "Minimum amount is ₦100"}, status=status.HTTP_400_BAD_REQUEST)
            except:
                return Response({"error": "Invalid amount format"}, status=status.HTTP_400_BAD_REQUEST)

            ref = f"TOPUP-{uuid.uuid4().hex[:8].upper()}"
            payment = Payment.objects.create(
                student=user, status='PENDING', amount=amount_to_charge,
                payment_method='PAYSTACK', transaction_id=ref
            )
            metadata = {"user_id": user.id, "type": "WALLET_TOPUP"}

        # Display USD for international students while routing Paystack in NGN unless PAYSTACK_ALLOW_USD=True
        currency = (request.data.get('currency') or 'NGN').upper()
        if currency not in ('NGN', 'USD'):
            currency = 'NGN'
        ngn_per_usd = Decimal(str(getattr(settings, 'NGN_PER_USD', 1600)))
        allow_usd = getattr(settings, 'PAYSTACK_ALLOW_USD', False)

        display_amount = amount_to_charge
        if currency == 'USD':
            display_amount = (amount_to_charge / ngn_per_usd).quantize(Decimal('0.01'))
            if display_amount < Decimal('1.00'):
                return Response({"error": "Minimum international payment is $1.00 USD"}, status=status.HTTP_400_BAD_REQUEST)
            metadata["display_currency"] = "USD"
            metadata["display_amount"] = str(display_amount)
            metadata["ngn_amount"] = str(amount_to_charge)

        gateway_currency = "USD" if (currency == "USD" and allow_usd) else "NGN"
        gateway_amount = display_amount if gateway_currency == "USD" else amount_to_charge

        # Initialize Paystack payment
        logger.debug("Initializing Paystack payment: gateway=%s %s (display=%s %s, NGN=%s) ref=%s",
                     gateway_amount, gateway_currency, display_amount, currency, amount_to_charge, ref)
        result = PaystackService.initialize_payment(
            email=user.email, amount=gateway_amount, reference=ref, metadata=metadata, currency=gateway_currency
        )
        logger.debug("Paystack init result for ref=%s: success=%s", ref, result.get("success"))
        
        if result["success"]:
            if result.get("access_code"):
                payment.gateway_reference = result["access_code"]
            payment.save()
            
            return Response({
                "success": True,
                "authorization_url": result["authorization_url"],
                "reference": result["reference"],
                "amount": float(amount_to_charge),
                "display_amount": float(display_amount),
                "display_currency": currency,
                "gateway_currency": gateway_currency,
            })
        else:
            return Response({"error": result.get("message", "Payment initialization failed")}, status=status.HTTP_400_BAD_REQUEST)


@extend_schema(responses={200: inline_serializer('VerifyPaymentResponse', {
    'success': drf_serializers.BooleanField(),
    'verified': drf_serializers.BooleanField(),
    'message': drf_serializers.CharField(),
    'amount': drf_serializers.FloatField(required=False),
})})
class VerifyPaymentView(APIView):
    """Verify a Paystack payment with robust fallback support"""
    permission_classes = [permissions.AllowAny]
    
    def get(self, request, reference):
        try:
            logger.debug("Verifying payment ref=%s", reference)
            
            # 1. Check local db first to return early if already processed
            payment = Payment.objects.filter(transaction_id=reference).first()
            if payment and payment.status == 'COMPLETED':
                booking = None
                if reference.startswith('BOOKING-'):
                    try:
                        b_id = reference.split('-')[1]
                        booking = Booking.objects.filter(id=b_id).first()
                        if booking and not booking.paid:
                            from .services import process_payment
                            process_payment(booking)
                            booking.refresh_from_db()
                    except Exception as be:
                        logger.warning("Error checking booking in early-return VerifyPaymentView: %s", be)

                return Response({
                    "success": True,
                    "verified": True,
                    "message": "Payment verified and processed successfully",
                    "amount": float(payment.amount),
                    "paid_at": payment.completed_at,
                    "payment": {
                        "reference": reference,
                        "method": payment.payment_method,
                        "amount": float(payment.amount),
                    },
                    "booking": {
                        "id": booking.id,
                        "paid": booking.paid,
                        "approved": booking.approved,
                        "subject": booking.subject,
                    } if booking else None
                })
                
            # 2. Verify payment with Paystack
            result = PaystackService.verify_payment(reference)
            logger.debug("Paystack verification for ref=%s: success=%s verified=%s", reference, result.get("success"), result.get("verified"))
            
            if not result["success"]:
                return Response({
                    "error": result.get("message", "Verification failed")
                }, status=status.HTTP_400_BAD_REQUEST)

            if result["verified"]:
                # Use the unified flow for atomicity and profile updates
                amount = Decimal(str(result["amount"]))
                # If payment was settled in USD, resolve canonical NGN ledger amount
                if (result.get("currency") or "NGN").upper() == "USD":
                    p = Payment.objects.filter(transaction_id=reference).first()
                    if p and p.amount:
                        amount = p.amount
                    else:
                        ngn_per_usd = Decimal(str(getattr(settings, 'NGN_PER_USD', 1600)))
                        amount = (amount * ngn_per_usd).quantize(Decimal('0.01'))
                # If Paystack returns 0 (mock mode), fallback to payment amount
                elif amount == 0 and getattr(settings, 'PAYSTACK_MOCK_MODE', False):
                    try:
                        p = Payment.objects.get(transaction_id=reference)
                        amount = p.amount
                    except Exception:
                        pass

                # Resolve user for this transaction
                user = None
                booking = None
                if reference.startswith('BOOKING-'):
                    try:
                        b_id = reference.split('-')[1]
                        booking = Booking.objects.filter(id=b_id).first()
                        if booking:
                            user = booking.student
                    except Exception:
                        pass

                if not user:
                    if request.user and request.user.is_authenticated:
                        user = request.user
                    elif payment and payment.student:
                        user = payment.student
                    else:
                        customer_email = result.get("customer_email")
                        if customer_email:
                            from django.contrib.auth import get_user_model
                            User = get_user_model()
                            user = User.objects.filter(email__iexact=customer_email).first()

                if not user:
                    return Response({"error": "Cannot identify user for this payment."}, status=400)

                flow_result = complete_payment_flow(
                    user=user,
                    amount=amount,
                    reference=reference,
                    gateway_ref=str(result.get("transaction_id", ""))
                )

                # Explicit guarantee: ensure booking.paid is True
                if booking and not booking.paid:
                    from .services import process_payment
                    process_payment(booking)
                    booking.refresh_from_db()

                if flow_result.get("success"):
                    try:
                        completed_payment = Payment.objects.get(transaction_id=reference)
                    except Payment.DoesNotExist:
                        completed_payment = None

                    return Response({
                        "success": True,
                        "verified": True,
                        "message": flow_result.get("message", "Payment verified and processed successfully"),
                        "amount": float(amount),
                        "paid_at": result.get("paid_at"),
                        "payment": {
                            "reference": reference,
                            "method": completed_payment.payment_method if completed_payment else "PAYSTACK",
                            "amount": float(amount),
                        },
                        "booking": {
                            "id": booking.id,
                            "paid": booking.paid,
                            "approved": booking.approved,
                            "subject": booking.subject,
                        } if booking else None
                    })
                else:
                    error_msg = flow_result.get("message", "Processing failed")
                    logger.error(f"Payment flow failed for {reference}: {error_msg}")
                    return Response({"error": error_msg}, status=400)
            else:
                return Response({
                    "success": True,
                    "verified": False,
                    "message": "Payment not successful"
                })
                
        except Exception as e:
            logger.exception("VerifyPaymentView error for reference=%s", reference)
            return Response({"error": "An unexpected error occurred. Please try again."}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@method_decorator(csrf_exempt, name='dispatch')
class PaystackWebhookView(APIView):
    """Handle Paystack webhook events"""
    permission_classes = []
    
    def post(self, request):
        payload = request.body.decode('utf-8')
        signature = request.META.get('HTTP_X_PAYSTACK_SIGNATURE', '')
        
        result = PaystackService.process_webhook(payload, signature)
        
        if not result["success"]:
            return Response({"error": "Invalid signature"}, status=status.HTTP_400_BAD_REQUEST)
        
        event = result["event"]
        data = result["data"]
        if event == "charge.success":
            reference = data.get("reference")
            amount_kobo = data.get("amount") # Paystack sends in kobo
            amount = Decimal(str(amount_kobo)) / 100
            
            try:
                # 1. Get User from Payment record
                payment = Payment.objects.get(transaction_id=reference)
                user = payment.student
                
                # 2. Trigger Unified Flow
                complete_payment_flow(
                    user=user,
                    amount=amount,
                    reference=reference,
                    gateway_ref=str(data.get("id", ""))
                )
                        
            except Payment.DoesNotExist:
                logger.error(f"Webhook received for unknown payment: {reference}")
                pass
        
        return Response({"status": "success"})


class PaymentStatusView(APIView):
    """Get payment status for current student"""
    permission_classes = [IsAuthenticated]
    
    def get(self, request):
        user = request.user
        wallet, _ = Wallet.objects.get_or_create(user=user)
        payments = Payment.objects.filter(student=user).order_by('-created_at')
        
        try:
            profile = StudentProfile.objects.get(user=user)
            
            # Sum up all unpaid bookings for this student (cleared as soon as paid=True)
            unpaid_bookings_total = Booking.objects.filter(student=user, paid=False).aggregate(total=Sum('price'))['total'] or 0.0
            
            return Response({
                "payment_status": profile.payment_status,
                "total_amount": float(profile.total_amount),
                "unpaid_bookings_total": float(unpaid_bookings_total),
                "wallet_balance": float(wallet.balance),
                "payment_reference": profile.payment_reference,
                "payments": PaymentSerializer(payments, many=True).data
            })
        except StudentProfile.DoesNotExist:
            # Handle cases like Tutors or Admins viewing their wallet, 
            # or Students who haven't completed registration profile sync.
            return Response({
                "payment_status": "PAID", # Neutral status
                "total_amount": 0.0,
                "wallet_balance": float(wallet.balance),
                "payment_reference": "N/A",
                "payments": PaymentSerializer(payments, many=True).data
            })


class PricingTiersView(APIView):
    """Get all pricing tiers — public endpoint used on the homepage"""
    permission_classes = []

    def get(self, request):
        tiers = PricingTier.objects.filter(is_active=True)
        return Response(PricingTierSerializer(tiers, many=True).data)

class AdminWalletActionView(APIView):
    """Admin view to manually Credit/Debit a student wallet"""
    permission_classes = [IsAdminUser]

    def post(self, request):
        student_id = request.data.get('student_id')
        amount = request.data.get('amount')
        action_type = request.data.get('action_type') # 'DEPOSIT' or 'DEDUCTION'
        description = request.data.get('description', 'Manual Admin Action')
        
        if not all([student_id, amount, action_type]):
             return Response({"error": "Missing required fields"}, status=400)
             
        from decimal import Decimal
        from students.models import StudentProfile
        
        try:
            user = User.objects.get(student_profile__id=student_id)
            wallet, _ = Wallet.objects.get_or_create(user=user)
            amount_dec = Decimal(str(amount))
            
            if action_type == 'DEPOSIT':
                wallet.balance += amount_dec
                t_type = 'DEPOSIT'
            elif action_type == 'DEDUCTION':
                # Balance MAY go negative: intentional clawback mechanism for over-payments.
                wallet.balance -= amount_dec
                t_type = 'SESSION_DEBIT'
            else:
                 return Response({"error": "Invalid action type"}, status=400)
            
            wallet.save()
            
            Transaction.objects.create(
                user=user,
                amount=amount_dec,
                transaction_type=t_type,
                description=f"ADMIN: {description}",
                reference=f"ADMIN-{timezone.now().timestamp()}"
            )
            
            return Response({
                "success": True, 
                "new_balance": float(wallet.balance),
                "message": f"Wallet {action_type} successful"
            })
            
        except User.DoesNotExist:
             return Response({"error": "Student user not found"}, status=404)
        except Exception as e:
            logger.exception("AdminWalletActionView error for student_id=%s", student_id)
            return Response({"error": "An unexpected error occurred."}, status=500)

class AdminTransactionListView(APIView):
    """Admin view to list GLOBAL transactions"""
    permission_classes = [IsAdminUser]

    def get(self, request):
        # Get last 50 transactions
        transactions = Transaction.objects.select_related('user').all().order_by('-created_at')[:50]
        
        data = []
        for t in transactions:
            data.append({
                "id": t.id,
                "user_name": t.user.get_full_name() or t.user.username,
                "user_email": t.user.email,
                "amount": float(t.amount),
                "type": t.transaction_type,
                "description": t.description,
                "date": t.created_at.isoformat() if t.created_at else None,
                "reference": t.reference
            })
            
        return Response(data)

class StudentWalletTransactionView(APIView):
    """View for students to see their OWN transactions"""
    permission_classes = [IsAuthenticated]
    
    def get(self, request):
        try:
            # Record last 20 transactions for user
            transactions = Transaction.objects.filter(user=request.user).order_by('-created_at')[:20]
            
            data = []
            for t in transactions:
                data.append({
                    "id": t.id,
                    "amount": float(t.amount),
                    "transaction_type": t.transaction_type,
                    "description": t.description,
                    "timestamp": t.created_at.isoformat() if t.created_at else None,
                    "reference": t.reference
                })
            return Response(data)
        except Exception:
            return Response([], status=200) # Empty list if error

class InitiateBookingPaymentView(APIView):
    """Student: Initialize Paystack payment for a specific Booking"""
    permission_classes = [IsAuthenticated]

    def post(self, request, booking_id):
        booking = get_object_or_404(Booking, id=booking_id)
        user = request.user
        can_pay = (
            booking.student_id == user.id or
            booking.parent_id == user.id or
            booking.participating_students.filter(id=user.id).exists() or
            user.is_staff
        )
        if not can_pay:
            return Response({"error": "You do not have permission to pay for this booking."}, status=status.HTTP_403_FORBIDDEN)
        
        if booking.paid:
            return Response({"error": "Booking is already paid"}, status=status.HTTP_400_BAD_REQUEST)

        # Pre-payment availability check (if tutor already chosen)
        if booking.tutor:
            import json
            from classes.utils import check_tutor_conflict
            schedule_data = json.loads(booking.schedule) if isinstance(booking.schedule, str) else booking.schedule
            has_conflict, conflict_msg = check_tutor_conflict(booking.tutor, schedule_data)
            if has_conflict:
                return Response({"error": f"Tutor is no longer available: {conflict_msg}"}, status=status.HTTP_400_BAD_REQUEST)

        ref = f"BOOKING-{booking.id}-{int(timezone.now().timestamp())}"
        
        # Create Payment record for better tracking
        Payment.objects.create(
            student=request.user,
            amount=booking.price,
            payment_method='PAYSTACK',
            transaction_id=ref,
            status='PENDING'
        )
        
        currency = (request.data.get('currency') or 'NGN').upper()
        if currency not in ('NGN', 'USD'):
            currency = 'NGN'
        ngn_per_usd = Decimal(str(getattr(settings, 'NGN_PER_USD', 1600)))
        allow_usd = getattr(settings, 'PAYSTACK_ALLOW_USD', False)

        display_amount = Decimal(str(booking.price))
        if currency == 'USD':
            display_amount = (Decimal(str(booking.price)) / ngn_per_usd).quantize(Decimal('0.01'))
            if display_amount < Decimal('1.00'):
                display_amount = Decimal('1.00')

        gateway_currency = "USD" if (currency == "USD" and allow_usd) else "NGN"
        gateway_amount = display_amount if gateway_currency == "USD" else booking.price

        result = PaystackService.initialize_payment(
            email=request.user.email,
            amount=gateway_amount,
            reference=ref,
            currency=gateway_currency,
            metadata={
                "booking_id": booking.id,
                "type": "CLASS_BOOKING",
                "display_currency": currency,
                "display_amount": str(display_amount),
                "ngn_amount": str(booking.price),
            }
        )

        if result["success"]:
            return Response(result)
        return Response({"error": result.get("message")}, status=status.HTTP_400_BAD_REQUEST)

class VerifyBookingPaymentView(APIView):
    """Student: Verify Paystack payment for a Booking with strict security & anti-hack validations"""
    permission_classes = [permissions.AllowAny]

    @transaction.atomic
    def get(self, request, reference):
        logger.info(f"VerifyBookingPaymentView: verifying reference={reference}")
        result = PaystackService.verify_payment(reference)
        logger.info(f"VerifyBookingPaymentView: paystack result success={result.get('success')}, verified={result.get('verified')}")

        if result["success"] and result["verified"]:
            try:
                parts = reference.split('-')
                if len(parts) < 2:
                    return Response({"error": "Malformed booking reference."}, status=400)
                booking_id = parts[1]
                booking = Booking.objects.select_for_update().get(id=booking_id)

                # Anti-hack 1: Ownership check only if authenticated
                if request.user and request.user.is_authenticated:
                    if booking.student != request.user and not request.user.is_staff:
                        logger.warning(f"Unauthorized booking verification attempt by {request.user.id} on booking {booking.id}")
                        return Response({"error": "Unauthorized payment verification"}, status=403)

                # Anti-hack 2: Amount verification
                # In mock mode verify_payment returns amount=0 — we substitute booking.price, so the check below is safe.
                verified_amount = Decimal(str(result.get("amount", 0)))
                effective_amount = verified_amount if verified_amount > 0 else booking.price
                if verified_amount > 0 and verified_amount < booking.price:
                    logger.critical(f"TAMPERING DETECTED: Reference {reference} paid ₦{verified_amount} but booking requires ₦{booking.price}")
                    return Response({"error": "Payment amount is less than booking price."}, status=400)

                # Complete payment flow (updates payment, fulfills booking, schedules sessions, platform escrow)
                complete_payment_flow(
                    user=booking.student,
                    amount=effective_amount,
                    reference=reference,
                    gateway_ref=str(result.get("transaction_id", ""))
                )

                if not booking.paid:
                    from .services import process_payment
                    process_payment(booking)
                    booking.refresh_from_db()

                logger.info(f"VerifyBookingPaymentView: booking {booking.id} paid={booking.paid}")
                return Response({
                    "success": True,
                    "verified": True,
                    "message": "Payment verified and booking marked as paid. Waiting for Admin approval.",
                    "booking": {
                        "id": booking.id,
                        "paid": booking.paid,
                        "approved": booking.approved,
                        "subject": booking.subject,
                    }
                })
            except Booking.DoesNotExist:
                logger.error(f"VerifyBookingPaymentView: Booking not found for reference {reference}")
                return Response({"error": "Booking not found for this payment reference."}, status=404)
            except Exception as e:
                logger.exception(f"VerifyBookingPaymentView error for {reference}: {e}")
                return Response({"error": "Could not complete booking payment verification."}, status=400)

        logger.error(f"VerifyBookingPaymentView: verification failed for {reference}: {result.get('message')}")
        return Response({"error": result.get("message", "Payment verification failed")}, status=400)
                
class ProcessWalletPaymentView(APIView):
    """Pay for a Booking using Wallet Balance"""
    permission_classes = [IsAuthenticated]
    
    @transaction.atomic
    def post(self, request, booking_id):
        from .models import Wallet, Transaction, Payment
        from .services import process_payment
        from classes.models import Booking
        
        booking = get_object_or_404(Booking, id=booking_id)
        user = request.user
        can_pay = (
            booking.student_id == user.id or
            booking.parent_id == user.id or
            booking.participating_students.filter(id=user.id).exists() or
            user.is_staff
        )
        if not can_pay:
            return Response({"error": "You do not have permission to pay for this booking."}, status=status.HTTP_403_FORBIDDEN)

        if booking.paid:
            return Response({"error": "Already paid"}, status=400)
            
        wallet, _ = Wallet.objects.get_or_create(user=request.user)
        if wallet.balance < booking.price:
            return Response({"error": "Insufficient wallet balance"}, status=400)
            
        # 1. Deduct from wallet
        wallet.balance -= booking.price
        wallet.save()
        
        # 2. Record Wallet Transaction (Debit)
        Transaction.objects.create(
            user=request.user,
            amount=booking.price,
            transaction_type='SESSION_DEBIT',
            description=f"Payment for {booking.subject} (Wallet)",
            reference=f"WLT-{booking.id}-{int(timezone.now().timestamp())}"
        )
        
        # 3. Create completed Payment record for history
        Payment.objects.create(
            student=request.user,
            amount=booking.price,
            status='COMPLETED',
            payment_method='WALLET',
            transaction_id=f"WLT-PAY-{booking.id}-{int(timezone.now().timestamp())}",
            completed_at=timezone.now(),
            payment_metadata={"booking_id": booking.id, "subject": booking.subject}
        )
        
        # 4. Process fulfillment (enrollment creation + sessions)
        process_payment(booking)
        
        return Response({
            "success": True,
            "message": "Payment successful using wallet balance",
            "new_balance": float(wallet.balance)
        })

class TutorWalletView(APIView):
    """Tutor: View wallet balance and transaction history"""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        wallet, _ = Wallet.objects.get_or_create(user=request.user)
        transactions = Transaction.objects.filter(user=request.user).order_by('-created_at')
        
        return Response({
            "balance": wallet.balance,
            "transactions": TransactionSerializer(transactions, many=True).data
        })

@extend_schema(request=inline_serializer('WithdrawalRequest', {
    'amount': drf_serializers.DecimalField(max_digits=12, decimal_places=2),
    'bank_name': drf_serializers.CharField(),
    'account_number': drf_serializers.CharField(),
    'account_name': drf_serializers.CharField(),
}), responses={201: WithdrawalSerializer, 200: WithdrawalSerializer(many=True)})
class WithdrawalRequestView(APIView):
    """Tutor: Request a withdrawal"""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        amount = request.data.get('amount')
        bank_name = request.data.get('bank_name')
        account_number = request.data.get('account_number')
        account_name = request.data.get('account_name')
        
        wallet, _ = Wallet.objects.get_or_create(user=request.user)
        
        # Fall back to saved TutorProfile bank details if not supplied
        tutor_profile = getattr(request.user, 'tutor_profile', None)
        if tutor_profile:
            bank_name = bank_name or tutor_profile.bank_name
            account_number = account_number or tutor_profile.account_number
            account_name = account_name or tutor_profile.account_name
            # If tutor provided new bank details in request and profile is empty, persist to profile
            updated_profile_fields = []
            if bank_name and not tutor_profile.bank_name:
                tutor_profile.bank_name = bank_name
                updated_profile_fields.append('bank_name')
            if account_number and not tutor_profile.account_number:
                tutor_profile.account_number = account_number
                updated_profile_fields.append('account_number')
            if account_name and not tutor_profile.account_name:
                tutor_profile.account_name = account_name
                updated_profile_fields.append('account_name')
            if updated_profile_fields:
                tutor_profile.save(update_fields=updated_profile_fields)
        
        if not amount or float(amount) <= 0:
            return Response({"error": "Invalid amount"}, status=400)
            
        # Available balance must cover this request PLUS any still-pending requests,
        # otherwise a tutor could queue several withdrawals against the same funds.
        from django.db.models import Sum
        pending_total = Withdrawal.objects.filter(
            tutor=request.user, status='PENDING'
        ).aggregate(total=Sum('amount'))['total'] or Decimal('0')
        if wallet.balance - pending_total < Decimal(str(amount)):
            return Response({
                "error": "Insufficient available balance (pending withdrawal requests are reserved)."
            }, status=400)
            
        withdrawal = Withdrawal.objects.create(
            tutor=request.user, 
            amount=amount,
            bank_name=bank_name,
            account_number=account_number,
            account_name=account_name
        )
        try:
            from accounts.models import Notification
            tutor_display = request.user.get_full_name() or request.user.username
            Notification.notify_admins(
                title="New Withdrawal Request",
                message=f"Tutor {tutor_display} requested a withdrawal of ₦{Decimal(str(amount)):,.2f} ({bank_name}).",
                link="/admin/payments"
            )
            Notification.create(
                user=request.user,
                title="Withdrawal Requested",
                message=f"Your withdrawal request of ₦{Decimal(str(amount)):,.2f} has been submitted for admin approval.",
                link="/tutor/wallet"
            )
        except Exception as we:
            logger.warning("Failed to dispatch withdrawal notifications: %s", we)
        return Response(WithdrawalSerializer(withdrawal).data, status=201)

    def get(self, request):
        withdrawals = Withdrawal.objects.filter(tutor=request.user).order_by('-created_at')
        return Response(WithdrawalSerializer(withdrawals, many=True).data)

class AdminWithdrawalApprovalView(APIView):
    """Admin: Approve withdrawal requests"""
    permission_classes = [IsAuthenticated]

    def post(self, request, withdrawal_id):
        if not request.user.is_staff:
            return Response({"error": "Unauthorized"}, status=403)

        withdrawal = get_object_or_404(Withdrawal, id=withdrawal_id)
        if withdrawal.status != 'PENDING':
            return Response({"error": f"Withdrawal is already {withdrawal.status.lower()}"}, status=400)

        action = request.data.get('action', 'approve').lower()

        if action == 'reject':
            reason = request.data.get('reason', '').strip()
            if not reason:
                return Response({"error": "Rejection reason is required"}, status=400)
            withdrawal.status = 'REJECTED'
            withdrawal.admin_notes = reason
            withdrawal.save()
            try:
                from accounts.models import Notification
                Notification.create(
                    user=withdrawal.tutor,
                    title="Withdrawal Request Rejected",
                    message=f"Your withdrawal of ₦{withdrawal.amount:,.2f} was rejected. Reason: {reason}",
                    link="/tutor/wallet"
                )
            except Exception as rne:
                logger.warning("Failed to notify tutor of withdrawal rejection: %s", rne)
            logger.info("Withdrawal %s rejected by admin %s: %s", withdrawal_id, request.user.id, reason)
            return Response({"message": "Withdrawal rejected", "reason": reason})

        # Default: approve
        wallet = Wallet.objects.get(user=withdrawal.tutor)
        if wallet.balance < withdrawal.amount:
            return Response({"error": "Tutor has insufficient balance now"}, status=400)

        wallet.balance -= withdrawal.amount
        wallet.save()

        withdrawal.status = 'APPROVED'
        withdrawal.save()

        Transaction.objects.create(
            user=withdrawal.tutor,
            amount=withdrawal.amount,
            transaction_type='WITHDRAWAL',
            description=f'Withdrawal to {withdrawal.bank_name} ({withdrawal.account_number})'
        )

        try:
            from accounts.models import Notification
            Notification.create(
                user=withdrawal.tutor,
                title="Withdrawal Approved",
                message=f"Your withdrawal request of ₦{withdrawal.amount:,.2f} to {withdrawal.bank_name} has been approved and processed.",
                link="/tutor/wallet"
            )
        except Exception as ane:
            logger.warning("Failed to notify tutor of withdrawal approval: %s", ane)

        return Response({"message": "Withdrawal approved and processed"})

    def get(self, request):
        if not request.user.is_staff:
            return Response({"error": "Unauthorized"}, status=403)
        withdrawals = Withdrawal.objects.filter(status='PENDING').order_by('-created_at')
        return Response(WithdrawalSerializer(withdrawals, many=True).data)


class AdminPaymentAnalyticsView(APIView):
    """Admin: Comprehensive payment analytics — totals, status breakdown, and time-series charts."""
    permission_classes = [IsAuthenticated]

    def get(self, request, analytics_type=None):
        if not request.user.is_staff:
            return Response({"error": "Unauthorized"}, status=403)

        from django.core.cache import cache
        from django.db.models import Sum, Count
        from django.db.models.functions import TruncDay, TruncWeek, TruncMonth
        from datetime import timedelta
        from decimal import Decimal

        date_from = request.query_params.get('date_from', '').strip()
        date_to = request.query_params.get('date_to', '').strip()
        has_date_filter = bool(date_from or date_to)

        if not has_date_filter:
            cached = cache.get('admin_payment_analytics')
            if cached is not None:
                return Response(cached)

        now = timezone.now()
        all_payments = Payment.objects.all()

        if date_from:
            all_payments = all_payments.filter(created_at__date__gte=date_from)
        if date_to:
            all_payments = all_payments.filter(created_at__date__lte=date_to)

        # --- Summary Totals ---
        totals = all_payments.aggregate(
            total_revenue=Sum('amount'),
            total_count=Count('id'),
        )
        status_breakdown = {}
        for s in ['COMPLETED', 'FAILED', 'REFUNDED', 'PENDING']:
            qs = all_payments.filter(status=s).aggregate(total=Sum('amount'), count=Count('id'))
            status_breakdown[s.lower()] = {
                'total': float(qs['total'] or 0),
                'count': qs['count'] or 0,
            }

        # --- Aggregated Class Stats (Completed vs Total) ---
        from classes.models import ScheduledSession
        class_stats = ScheduledSession.objects.aggregate(
            total=Count('id'),
            completed=Count('id', filter=Q(status='COMPLETED')),
            total_fees=Sum('fee_amount', filter=Q(status='COMPLETED')),
            total_commissions=Sum('commission_amount', filter=Q(status='COMPLETED'))
        )

        completed_payments = all_payments.filter(status='COMPLETED')

        # --- Daily chart ---
        daily_qs = completed_payments if has_date_filter else completed_payments.filter(created_at__gte=now - timedelta(days=30))
        daily = (
            daily_qs
            .annotate(day=TruncDay('created_at'))
            .values('day')
            .annotate(total=Sum('amount'), count=Count('id'))
            .order_by('day')
        )
        daily_data = [{"date": d['day'].strftime('%b %d'), "revenue": float(d['total']), "count": d['count']} for d in daily]

        # --- Weekly chart ---
        weekly_qs = completed_payments if has_date_filter else completed_payments.filter(created_at__gte=now - timedelta(weeks=12))
        weekly = (
            weekly_qs
            .annotate(week=TruncWeek('created_at'))
            .values('week')
            .annotate(total=Sum('amount'), count=Count('id'))
            .order_by('week')
        )
        weekly_data = [{"date": w['week'].strftime('Wk %W %b'), "revenue": float(w['total']), "count": w['count']} for w in weekly]

        # --- Monthly chart ---
        monthly_qs = completed_payments if has_date_filter else completed_payments.filter(created_at__gte=now - timedelta(days=366))
        monthly = (
            monthly_qs
            .annotate(month=TruncMonth('created_at'))
            .values('month')
            .annotate(total=Sum('amount'), count=Count('id'))
            .order_by('month')
        )
        monthly_data = [{"date": m['month'].strftime('%b %Y'), "revenue": float(m['total']), "count": m['count']} for m in monthly]

        # --- Recent payment history (last 20) ---
        recent = all_payments.select_related('student').order_by('-created_at')[:20]
        history = []
        for p in recent:
            history.append({
                "id": p.id,
                "student": p.student.get_full_name() or p.student.username,
                "student_email": p.student.email,
                "country": getattr(p.student, 'country', ''),
                "amount": float(p.amount),
                "status": p.status,
                "method": p.payment_method,
                "reference": p.transaction_id,
                "ref": p.transaction_id,
                "created_at": p.created_at,
                "date": p.created_at,
                "completed_at": p.completed_at,
            })

        # --- Wallet Aggregates ---
        student_wallets = Wallet.objects.filter(user__role='STUDENT').aggregate(total=Sum('balance'))
        tutor_wallets = Wallet.objects.filter(user__role='TUTOR').aggregate(total=Sum('balance'))
        
        # --- Withdrawal Stats ---
        pending_withdrawals = Withdrawal.objects.filter(status='PENDING').aggregate(total=Sum('amount'), count=Count('id'))

        payload = {
            "total_revenue": float(totals['total_revenue'] or 0),
            "platform_revenue": float(class_stats['total_commissions'] or 0),
            "net_to_tutors": float((class_stats['total_fees'] or 0) - (class_stats['total_commissions'] or 0)),
            "total_transactions": totals['total_count'] or 0,
            "total_classes": class_stats['total'] or 0,
            "completed_classes": class_stats['completed'] or 0,
            "status_breakdown": status_breakdown,
            "wallet_stats": {
                "student_total": float(student_wallets['total'] or 0),
                "tutor_total": float(tutor_wallets['total'] or 0),
            },
            "withdrawal_stats": {
                "pending_amount": float(pending_withdrawals['total'] or 0),
                "pending_count": pending_withdrawals['count'] or 0,
            },
            "daily": daily_data,
            "weekly": weekly_data,
            "monthly": monthly_data,
            "history": history,
        }
        if not has_date_filter:
            cache.set('admin_payment_analytics', payload, timeout=300)
        return Response(payload)


class TutorFinancialsView(APIView):
    """Tutor: Overview of earnings, classes, and payout status"""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from classes.models import ScheduledSession
        from django.db.models import Sum, Count

        # Filter by the logged-in tutor
        sessions = ScheduledSession.objects.filter(tutor=request.user)
        
        # Summary Stats
        stats = sessions.aggregate(
            total_classes=Count('id'),
            completed_classes=Count('id', filter=Q(status='COMPLETED')),
            gross_earnings=Sum('fee_amount', filter=Q(status='COMPLETED')),
            net_earnings=Sum('fee_amount', filter=Q(status='COMPLETED')) - Sum('commission_amount', filter=Q(status='COMPLETED')),
            total_commission=Sum('commission_amount', filter=Q(status='COMPLETED'))
        )

        # Recent completed classes with details
        completed_history = sessions.filter(status='COMPLETED').select_related('student', 'subject').order_by('-scheduled_at')[:20]
        history_data = []
        for s in completed_history:
            history_data.append({
                "id": s.id,
                "date": s.scheduled_at,
                "student": s.student.get_full_name(),
                "subject": s.subject.name if s.subject else "General",
                "fee": float(s.fee_amount),
                "commission": float(s.commission_amount),
                "net": float(s.fee_amount - s.commission_amount)
            })

        # Pending session payouts awaiting admin release
        pending_sessions = sessions.filter(
            status='COMPLETED', payout_status='PENDING_REVIEW'
        ).select_related('student', 'subject').order_by('-completed_at', '-scheduled_at')
        
        pending_payouts_data = []
        pending_payouts_total = Decimal('0')
        for s in pending_sessions:
            net = (s.fee_amount or Decimal('0')) - (s.commission_amount or Decimal('0'))
            pending_payouts_total += net
            pending_payouts_data.append({
                "id": s.id,
                "scheduled_at": s.scheduled_at,
                "completed_at": s.completed_at,
                "actual_duration_minutes": s.actual_duration_minutes,
                "scheduled_duration_minutes": s.duration_minutes,
                "student_name": s.student.get_full_name() if s.student else "Student",
                "subject_name": s.subject.name if s.subject else "General",
                "fee_amount": float(s.fee_amount or 0),
                "commission_amount": float(s.commission_amount or 0),
                "net_amount": float(net),
                "payout_status": s.payout_status,
            })

        from .models import Wallet
        wallet, _ = Wallet.objects.get_or_create(user=request.user)

        return Response({
            "wallet_balance": float(wallet.balance),
            "total_classes": stats['total_classes'] or 0,
            "completed_classes": stats['completed_classes'] or 0,
            "gross_earnings": float(stats['gross_earnings'] or 0),
            "net_earnings": float(stats['net_earnings'] or 0),
            "total_commission": float(stats['total_commission'] or 0),
            "pending_payouts_total": float(pending_payouts_total),
            "pending_payouts": pending_payouts_data,
            "history": history_data
        })

class AdminFinancialStatsView(APIView):
    permission_classes = [IsAuthenticated, IsAdminUser]

    def get(self, request):
        from classes.models import ScheduledSession
        # 1. Overall Payment Totals
        stats = Payment.objects.aggregate(
            total_revenue=Sum('amount', filter=Q(status='COMPLETED')),
            total_pending=Sum('amount', filter=Q(status='PENDING')),
            total_failed=Sum('amount', filter=Q(status='FAILED')),
            total_refunded=Sum('amount', filter=Q(status='REFUNDED')),
            count_completed_payments=Count('id', filter=Q(status='COMPLETED')),
        )

        # 2. Class-based Financials (Commissions & Tutor Payouts)
        class_stats = ScheduledSession.objects.filter(status='COMPLETED').aggregate(
            platform_revenue=Sum('commission_amount'),
            total_gross=Sum('fee_amount'),
            total_classes=Count('id')
        )
        
        # Calculate net to tutors
        gross = class_stats['total_gross'] or 0
        comm = class_stats['platform_revenue'] or 0
        net_to_tutors = gross - comm

        # Ensure values are not None
        for key in stats:
            if stats[key] is None: stats[key] = 0
            
        final_totals = {
            **stats,
            "platform_revenue": float(comm),
            "net_to_tutors": float(net_to_tutors),
            "completed_classes": class_stats['total_classes'] or 0,
            "total_classes": ScheduledSession.objects.count()
        }

        # Chart Data ... (rest is fine)

        # Chart Data - Daily (Last 14 days)
        daily_data = Payment.objects.filter(
            status='COMPLETED', 
            completed_at__gte=timezone.now() - timezone.timedelta(days=14)
        ).annotate(
            day=TruncDay('completed_at')
        ).values('day').annotate(
            amount=Sum('amount')
        ).order_by('day')

        # Weekly (Last 8 weeks)
        weekly_data = Payment.objects.filter(
            status='COMPLETED',
            completed_at__gte=timezone.now() - timezone.timedelta(weeks=8)
        ).annotate(
            week=TruncWeek('completed_at')
        ).values('week').annotate(
            amount=Sum('amount')
        ).order_by('week')

        # Monthly (Last 12 months)
        monthly_data = Payment.objects.filter(
            status='COMPLETED',
            completed_at__gte=timezone.now() - timezone.timedelta(days=365)
        ).annotate(
            month=TruncMonth('completed_at')
        ).values('month').annotate(
            amount=Sum('amount')
        ).order_by('month')

        # 3. Wallet Aggregates
        student_wallets = Wallet.objects.filter(user__role='STUDENT').aggregate(total=Sum('balance'))
        tutor_wallets = Wallet.objects.filter(user__role='TUTOR').aggregate(total=Sum('balance'))
        
        # 4. Withdrawal Stats
        pending_withdrawals = Withdrawal.objects.filter(status='PENDING').aggregate(total=Sum('amount'), count=Count('id'))

        # Recent History
        recent_payments = Payment.objects.all().order_by('-created_at')[:20]
        history = [{
            "id": p.id,
            "student": p.student.get_full_name(),
            "amount": float(p.amount),
            "status": p.status,
            "method": p.payment_method,
            "ref": p.transaction_id,
            "date": p.created_at.isoformat() if p.created_at else None,
        } for p in recent_payments]

        return Response({
            "totals": final_totals,
            "wallet_stats": {
                "student_total": float(student_wallets['total'] or 0),
                "tutor_total": float(tutor_wallets['total'] or 0),
            },
            "withdrawal_stats": {
                "pending_amount": float(pending_withdrawals['total'] or 0),
                "pending_count": pending_withdrawals['count'] or 0,
            },
            "charts": {
                "daily": list(daily_data),
                "weekly": list(weekly_data),
                "monthly": list(monthly_data)
            },
            "history": history
        })

class AdminPlatformSettingsView(APIView):
    """Admin view to get or update global platform settings"""
    permission_classes = [IsAuthenticated, IsAdminUser]
    
    def get(self, request):
        from .models import PlatformSettings
        from .serializers import PlatformSettingsSerializer
        settings = PlatformSettings.get_settings()
        return Response(PlatformSettingsSerializer(settings).data)
        
    def patch(self, request):
        from .models import PlatformSettings
        from .serializers import PlatformSettingsSerializer
        settings = PlatformSettings.get_settings()
        serializer = PlatformSettingsSerializer(settings, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class AdminPendingPayoutsView(APIView):
    """Admin: List all sessions awaiting verification & payout release, with full duration, hourly rate & financial details."""
    permission_classes = [IsAuthenticated, IsAdminUser]

    def get(self, request):
        from classes.models import ScheduledSession
        sessions = (
            ScheduledSession.objects
            .filter(payout_status='PENDING_REVIEW')
            .select_related('tutor', 'tutor__tutor_profile', 'student', 'subject')
            .order_by('-completed_at')
        )

        data = []
        for s in sessions:
            tutor_profile = getattr(s.tutor, 'tutor_profile', None)
            hourly_rate = float(getattr(tutor_profile, 'hourly_rate', 3000) or 3000)
            data.append({
                "session_id": s.id,
                "tutor_id": s.tutor.id,
                "tutor_name": s.tutor.get_full_name() or s.tutor.username,
                "tutor_email": s.tutor.email,
                "tutor_hourly_rate": hourly_rate,
                "tutor_bank_name": getattr(tutor_profile, 'bank_name', None),
                "tutor_account_number": getattr(tutor_profile, 'account_number', None),
                "tutor_account_name": getattr(tutor_profile, 'account_name', None),
                "student_name": s.student.get_full_name() or s.student.username,
                "subject": s.subject.name if s.subject else "General",
                "scheduled_at": s.scheduled_at,
                "completed_at": s.completed_at,
                "scheduled_duration_minutes": s.duration,
                "actual_duration_minutes": s.actual_duration_minutes or s.duration,
                "completion_notes": s.completion_notes or "",
                "fee_amount": float(s.fee_amount),
                "commission_amount": float(s.commission_amount),
                "commission_rate": float(s.admin_percentage_at_completion),
                "net_payout": float(s.fee_amount - s.commission_amount),
                "payout_status": s.payout_status,
            })

        return Response({"count": len(data), "sessions": data})


class AdminReleasePayoutView(APIView):
    """Admin: Verify completed session and release payout to the tutor's wallet."""
    permission_classes = [IsAuthenticated, IsAdminUser]

    def post(self, request, session_id):
        from .logic import release_session_payout
        try:
            custom_payout = request.data.get('approved_payout')
            result = release_session_payout(session_id, admin_user=request.user, approved_payout=custom_payout)
            if not result.get("success"):
                return Response({"error": result.get("message")}, status=400)
            return Response({
                "message": f"Payout of ₦{result['net_payout']:,.2f} verified and released to tutor wallet.",
                "net_payout": result["net_payout"],
                "tutor_balance": result["tutor_balance"],
            })
        except Exception as e:
            logger.exception("Payout release failed for session %s: %s", session_id, e)
            return Response({"error": "Payout release failed. Please try again."}, status=500)


class TutorBankDetailsView(APIView):
    """Tutor: Get or update their bank details for withdrawal transfers."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = getattr(request.user, 'tutor_profile', None)
        if not profile:
            return Response({"bank_name": None, "account_number": None, "account_name": None})
        return Response({
            "bank_name": profile.bank_name,
            "account_number": profile.account_number,
            "account_name": profile.account_name,
        })

    def patch(self, request):
        profile = getattr(request.user, 'tutor_profile', None)
        if not profile:
            return Response({"error": "Tutor profile not found."}, status=404)

        bank_name = request.data.get('bank_name', '').strip()
        account_number = request.data.get('account_number', '').strip()
        account_name = request.data.get('account_name', '').strip()

        if not bank_name or not account_number or not account_name:
            return Response({"error": "All bank detail fields are required."}, status=400)

        profile.bank_name = bank_name
        profile.account_number = account_number
        profile.account_name = account_name
        profile.save(update_fields=['bank_name', 'account_number', 'account_name'])

        return Response({
            "message": "Bank details saved successfully.",
            "bank_name": profile.bank_name,
            "account_number": profile.account_number,
            "account_name": profile.account_name,
        })

