# type: ignore
# pyre-ignore-all-errors
# pylint: skip-file
from rest_framework import serializers
from django.contrib.auth import get_user_model
from django.conf import settings
from decimal import Decimal
import logging
logger = logging.getLogger(__name__)

User = get_user_model()

def get_rate_by_level(level):
    """Dynamic rate based on student educational level"""
    if level in ['CAMBRIDGE_IGCSE', 'CAMBRIDGE_ALEVEL', 'IB_DIPLOMA', 'SAT_PREP', 'IELTS_PREP']:
        return Decimal('3500.00')
    if level in ['JAMB', 'WAEC', 'NECO', 'CAMBRIDGE_LOWER']:
        return Decimal('2500.00')
    if level in ['SECONDARY', 'JUNIOR_WAEC', 'CAMBRIDGE_PRIMARY']:
        return Decimal('2000.00')
    return Decimal('1500.00')

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'role', 'phone', 'first_name', 'last_name', 'admission_number', 'dob', 'country', 'timezone', 'preferred_language', 'is_superuser', 'is_staff')
        read_only_fields = ('id', 'role', 'admission_number', 'is_superuser', 'is_staff')

class AdminUserManagementSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=False)
    
    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'role', 'phone', 'first_name', 'last_name', 'dob', 'country', 'password', 'is_superuser', 'is_staff', 'gender')

    def create(self, validated_data):
        password = validated_data.pop('password', None)
        user = User.objects.create_user(**validated_data)
        if password:
            user.set_password(password)
            user.save()
        if user.role == 'STUDENT':
            from students.models import StudentProfile
            StudentProfile.objects.get_or_create(
                user=user,
                defaults={
                    'approval_status': 'APPROVED',
                    'payment_status': 'UNPAID',
                    'enrolled_course': 'General Studies',
                }
            )
        elif user.role == 'TUTOR':
            # Auto-create a TutorProfile so the tutor can log in immediately
            # and /api/tutors/me/ returns their profile instead of 404.
            # Status is set to APPROVED since the admin is manually adding them.
            from tutors.models import TutorProfile
            TutorProfile.objects.get_or_create(
                user=user,
                defaults={
                    'status': 'APPROVED',
                    'subjects_to_teach': '',
                    'availability_days': '',
                    'availability_hours': '',
                    'experience_years': 0,
                    'mode': 'ONLINE',
                }
            )
        return user

    def update(self, instance, validated_data):
        password = validated_data.pop('password', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if password:
            instance.set_password(password)
        instance.save()
        return instance

class PendingStudentSerializer(serializers.ModelSerializer):
    profile_data = serializers.SerializerMethodField()
    
    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'phone', 'first_name', 'last_name', 'gender', 'dob', 'country', 'timezone', 'preferred_language', 'profile_data', 'is_parent_account')

    def get_profile_data(self, obj):
        try:
            from students.serializers import StudentProfileSerializer
            # student_profile is a OneToOneField reverse accessor;
            # select_related in the view pre-loads it — no extra query here
            return StudentProfileSerializer(obj.student_profile).data
        except Exception:
            return None

from .models import Notification

class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = '__all__'

from datetime import date
import random

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)
    parent_first_name = serializers.CharField(required=False, allow_blank=True)
    parent_last_name = serializers.CharField(required=False, allow_blank=True)
    parent_email = serializers.CharField(required=False, allow_blank=True)
    parent_password = serializers.CharField(required=False, allow_blank=True)
    relationship = serializers.CharField(required=False, allow_blank=True)
    address = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model = User
        fields = (
            'username', 'email', 'password', 'role', 'phone', 
            'first_name', 'last_name', 'dob', 'gender', 'country', 
            'timezone', 'preferred_language',
            'parent_first_name', 'parent_last_name', 'parent_email', 
            'parent_password', 'relationship', 'address',
            'days_per_week', 'hours_per_week', 'preferred_days', 'preferred_time', 'preferred_time_exact', 'class_type', 'level', 'preferred_tutor_id', 'subject_enrollments', 'preferred_tutor', 'enrolled_course',
            'target_exam_type', 'target_exam_year', 'total_amount', 'family_members_count'
        )
    
    # Extra fields not on User model but needed for registration
    days_per_week = serializers.IntegerField(required=False, default=3)
    hours_per_week = serializers.FloatField(required=False, default=1.0)
    preferred_days = serializers.CharField(required=False, allow_blank=True)
    preferred_time = serializers.CharField(required=False, allow_blank=True)
    preferred_time_exact = serializers.CharField(required=False, allow_blank=True)
    class_type = serializers.CharField(required=False, default='ONE_ON_ONE')
    level = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    preferred_tutor_id = serializers.IntegerField(required=False, allow_null=True)
    subject_enrollments = serializers.JSONField(required=False, write_only=True)
    preferred_tutor = serializers.PrimaryKeyRelatedField(queryset=User.objects.filter(role='TUTOR'), required=False, allow_null=True)
    enrolled_course = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    target_exam_type = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    target_exam_year = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    total_amount = serializers.DecimalField(required=False, max_digits=10, decimal_places=2, default=0.00)
    family_members_count = serializers.IntegerField(required=False, default=1)


    def generate_admission_number(self, course_code="GEN"):
        year = date.today().year
        serial = random.randint(10000, 99999) # Increased range to 5 digits
        return f"HEMI/{year}/{course_code}/{serial}"

    def calculate_age(self, born):
        today = date.today()
        return today.year - born.year - ((today.month, today.day) < (born.month, born.day))

    def validate(self, attrs):
        # 1. Extract tutor and schedule info
        subject_enrollments = attrs.get('subject_enrollments', [])
        preferred_days = attrs.get('preferred_days', '')
        preferred_time_exact = attrs.get('preferred_time_exact', '')
        
        if subject_enrollments and (preferred_days or preferred_time_exact):
            # Parse proposed schedule
            days = [d.strip() for d in preferred_days.split(',') if d.strip()]
            times = [t.strip() for t in preferred_time_exact.split(',') if t.strip()]
            
            # Zip into slot list
            proposed_schedule = []
            for d, t in zip(days, times):
                proposed_schedule.append({'day': d, 'time': t})
            
            if proposed_schedule:
                from classes.utils import check_tutor_conflict
                
                # Check each tutor in enrollments
                for enrollment in subject_enrollments:
                    tutor_id = enrollment.get('preferred_tutor_id')
                    if tutor_id:
                        try:
                            tutor_user = User.objects.get(id=int(tutor_id), role='TUTOR')
                            has_conflict, msg = check_tutor_conflict(tutor_user, proposed_schedule)
                            if has_conflict:
                                raise serializers.ValidationError({
                                    "error": f"Tutor {tutor_user.get_full_name()} conflict: {msg} Please choose another time or tutor."
                                })
                        except User.DoesNotExist:
                            pass
        
        return attrs

    def create(self, validated_data):
        try:
            # Extract parent data
            parent_email = validated_data.pop('parent_email', None)
            parent_pwd = validated_data.pop('parent_password', None)
            parent_fname = validated_data.pop('parent_first_name', '')
            parent_lname = validated_data.pop('parent_last_name', '')
            relationship = validated_data.pop('relationship', '')
            address = validated_data.pop('address', '')
            
            dob = validated_data.get('dob')
            age = self.calculate_age(dob) if dob else 20
            
            # Student User Loop (Handle Admission Number Uniqueness)
            user = None
            max_retries = 3
            for i in range(max_retries):
                try:
                    user = User.objects.create_user(
                        username=validated_data['username'],
                        email=validated_data.get('email', ''),
                        password=validated_data['password'],
                        role='STUDENT',
                        first_name=validated_data.get('first_name', ''),
                        last_name=validated_data.get('last_name', ''),
                        dob=dob,
                        gender=validated_data.get('gender'),
                        country=validated_data.get('country'),
                        timezone=validated_data.get('timezone'),
                        preferred_language=validated_data.get('preferred_language', 'English'),
                        admission_number=self.generate_admission_number()
                    )
                    break
                except Exception as e:
                    if i == max_retries - 1:
                        # Use a more specific error detail if possible
                        raise serializers.ValidationError({"error": f"Username or ID collision: {str(e)}"})
                    continue
            
            if not user:
                raise serializers.ValidationError({"error": "Failed to create student user."})

            parent_user = None
            if age < 18 and parent_email and parent_pwd:
                try:
                    # Create Parent User
                    p_username = f"parent_{user.username}_{random.randint(10, 99)}"
                    parent_user = User.objects.create_user(
                        username=p_username,
                        email=parent_email,
                        password=parent_pwd,
                        role='PARENT',
                        is_parent_account=True,
                        first_name=parent_fname,
                        last_name=parent_lname
                    )
                except Exception as e:
                    logger.warning("Non-critical error creating parent user: %s", e)
                
            # Extract enrollment preferences
            days_per_week = validated_data.pop('days_per_week', 3)
            hours_per_week = validated_data.pop('hours_per_week', 1.0)
            preferred_days = validated_data.pop('preferred_days', '')
            preferred_time = validated_data.pop('preferred_time', '')
            preferred_time_exact = validated_data.pop('preferred_time_exact', '')
            class_type = validated_data.pop('class_type', 'ONE_ON_ONE')
            level = validated_data.pop('level', None)
            target_exam_type = validated_data.pop('target_exam_type', None)
            target_exam_year = validated_data.pop('target_exam_year', None)
            preferred_tutor_id = validated_data.pop('preferred_tutor_id', None)
            preferred_start_date = validated_data.pop('preferred_start_date', None)
            family_members_count = validated_data.pop('family_members_count', 1)
            
            # Zip preferences into a formal schedule list
            import json
            days_list = [d.strip().upper() for d in str(preferred_days).split(',') if d.strip()]
            times_list = [t.strip() for t in str(preferred_time_exact).split(',') if t.strip()]
            default_time = times_list[0] if times_list else (preferred_time or "10:00 AM")
            enrollment_schedule = []
            for i, d in enumerate(days_list):
                t = times_list[i] if i < len(times_list) else default_time
                enrollment_schedule.append({"day": d, "time": t})
            
            # Extract subject enrollments if any
            subject_enrollments = validated_data.pop('subject_enrollments', [])
            enrolled_course_str = validated_data.get('enrolled_course', "General Studies")
            if subject_enrollments:
                subject_names = [item.get('subject') for item in subject_enrollments if item.get('subject')]
                if subject_names:
                    enrolled_course_str = ", ".join(subject_names)

            # Create Student Profile
            from students.models import StudentProfile
            import uuid
            from decimal import Decimal
            
            # FIX: Sanitize preferred_tutor_id and verify it exists
            final_tutor = None
            if preferred_tutor_id and str(preferred_tutor_id).strip():
                try: 
                    t_id = int(preferred_tutor_id)
                    final_tutor = User.objects.filter(id=t_id, role='TUTOR').first()
                except (ValueError, TypeError):
                    pass  # non-numeric tutor id — fall through to admin assignment

            # Numeric values for pricing calculations
            try:
                d_per_w = max(1, int(days_per_week))
                h_per_w = float(hours_per_week)
            except (ValueError, TypeError):
                d_per_w = 3
                h_per_w = 1.0

            hours_per_session = h_per_w / d_per_w if d_per_w > 0 else h_per_w
            if hours_per_session <= 0:
                hours_per_session = 1.0

            # Determine baseline tutor rate (or level-based rate)
            base_rate = Decimal('3000.00')
            if final_tutor and hasattr(final_tutor, 'tutor_profile') and final_tutor.tutor_profile and final_tutor.tutor_profile.hourly_rate:
                base_rate = final_tutor.tutor_profile.hourly_rate
            else:
                level_rate = get_rate_by_level(level)
                if level_rate:
                    base_rate = Decimal(str(level_rate))

            # Booking type & family fee calculation
            booking_type = class_type if class_type in ('FAMILY_SHARED', 'FAMILY_BUNDLE') else 'INDIVIDUAL'
            try:
                num_students = max(1, int(family_members_count))
            except (ValueError, TypeError):
                num_students = 1

            from classes.family_pricing import calculate_family_fee
            pricing_quote = calculate_family_fee(
                tutor_hourly_rate=base_rate,
                hours_per_session=hours_per_session,
                days_per_week=d_per_w,
                student_count=num_students,
                booking_type=booking_type,
                weeks=4
            )
            calculated_price = pricing_quote['final_price']
            original_price = pricing_quote['original_price']
            discount_amount = pricing_quote['discount_amount']
            discount_percent = pricing_quote['discount_percentage']

            profile, _ = StudentProfile.objects.update_or_create(
                user=user,
                defaults={
                    'parent': parent_user,
                    'relationship': relationship,
                    'address': address,
                    'enrolled_course': enrolled_course_str,
                    'days_per_week': d_per_w,
                    'hours_per_week': Decimal(str(hours_per_week)),
                    'preferred_days': preferred_days,
                    'preferred_time': preferred_time,
                    'preferred_time_exact': preferred_time_exact,
                    'class_type': class_type,
                    'level': level,
                    'target_exam_type': target_exam_type,
                    'target_exam_year': target_exam_year,
                    'preferred_tutor': final_tutor,
                    'assigned_tutor': final_tutor,
                    'approval_status': 'PENDING',
                    'payment_reference': f"HEMI-{uuid.uuid4().hex[:8].upper()}",
                    'total_amount': calculated_price,
                    'payment_status': 'UNPAID'
                }
            )

            # Create formal Enrollment objects for each subject with status='PENDING'
            from students.models import Enrollment
            from programs.models import Subject, Program

            if subject_enrollments:
                for enrollment in subject_enrollments:
                    subj_name = enrollment.get('subject')
                    pref_t_id = enrollment.get('preferred_tutor_id')
                    
                    if subj_name:
                        try:
                            t_user = User.objects.filter(id=int(pref_t_id), role='TUTOR').first() if pref_t_id else final_tutor
                            s_obj = Subject.objects.filter(name__iexact=subj_name).first() or \
                                    Subject.objects.filter(name__icontains=subj_name).first()
                            
                            current_rate = base_rate
                            if t_user and hasattr(t_user, 'tutor_profile') and t_user.tutor_profile and t_user.tutor_profile.hourly_rate:
                                current_rate = t_user.tutor_profile.hourly_rate

                            if s_obj is None:
                                default_prog, _ = Program.objects.get_or_create(
                                    name="General Education",
                                    defaults={'program_type': 'WESTERN'}
                                )
                                s_obj, _ = Subject.objects.get_or_create(
                                    name=subj_name,
                                    defaults={'program': default_prog, 'admin_percentage': 20}
                                )

                            Enrollment.objects.create(
                                student=profile,
                                subject=s_obj,
                                tutor=t_user,
                                hourly_rate=current_rate,
                                hours_per_week=Decimal(str(round(hours_per_session, 2))),
                                days_per_week=d_per_w,
                                preferred_days=preferred_days,
                                schedule=json.dumps(enrollment_schedule) if enrollment_schedule else None,
                                preferred_start_date=preferred_start_date,
                                status='PENDING'
                            )
                        except Exception as e:
                            logger.warning("Error creating auto-enrollment for %s: %s", subj_name, e)
            elif enrolled_course_str:
                # Default single subject enrollment if no subject_enrollments list
                try:
                    s_obj = Subject.objects.filter(name__iexact=enrolled_course_str).first() or \
                            Subject.objects.filter(name__icontains=enrolled_course_str).first()
                    if s_obj is None:
                        default_prog, _ = Program.objects.get_or_create(
                            name="General Education",
                            defaults={'program_type': 'WESTERN'}
                        )
                        s_obj, _ = Subject.objects.get_or_create(
                            name=enrolled_course_str,
                            defaults={'program': default_prog, 'admin_percentage': 20}
                        )
                    Enrollment.objects.create(
                        student=profile,
                        subject=s_obj,
                        tutor=final_tutor,
                        hourly_rate=base_rate,
                        hours_per_week=Decimal(str(round(hours_per_session, 2))),
                        days_per_week=d_per_w,
                        preferred_days=preferred_days,
                        schedule=json.dumps(enrollment_schedule) if enrollment_schedule else None,
                        preferred_start_date=preferred_start_date,
                        status='PENDING'
                    )
                except Exception as e:
                    logger.warning("Error creating default enrollment for %s: %s", enrolled_course_str, e)

            # Create Booking instance (Pending Payment & Pending Admin Approval)
            from classes.models import Booking
            booking = Booking.objects.create(
                student=user,
                parent=parent_user,
                tutor=final_tutor,
                subject=enrolled_course_str,
                price=calculated_price,
                original_price=original_price,
                sibling_discount_amount=discount_amount,
                sibling_discount_percentage=discount_percent,
                schedule=json.dumps(enrollment_schedule) if enrollment_schedule else json.dumps([]),
                hours_per_week=Decimal(str(hours_per_week)),
                hours_per_session=Decimal(str(round(hours_per_session, 2))),
                learning_level=level or 'PRIMARY',
                class_structure=class_type or 'ONE_ON_ONE',
                booking_type=booking_type,
                preferred_start_date=preferred_start_date,
                paid=False,
                approved=False
            )

            # Generate and Send Admission Letter
            try:
                from core.utils.pdf_generator import generate_admission_letter
                from applications.email_service import send_admission_letter_email
                
                enrollment_data = []
                for enr in profile.enrollments.all():
                    enrollment_data.append({
                        'subject_name': enr.subject.name,
                        'tutor_name': f"{enr.tutor.first_name} {enr.tutor.last_name}" if enr.tutor else "TBA",
                        'hourly_rate': float(enr.hourly_rate or 0),
                        'hours_per_week': float(enr.hours_per_week or 0),
                        'weekly_rate': float(enr.weekly_rate or 0),
                        'monthly_rate': float(enr.monthly_rate or 0),
                        'days': enr.preferred_days or "TBA",
                        'time': profile.preferred_time_exact or "TBA",
                    })
                
                payment_url = f"{settings.FRONTEND_URL}/payment?booking_id={booking.id}" if hasattr(settings, 'FRONTEND_URL') else f"http://localhost:5173/payment?booking_id={booking.id}"
                
                letter_path = generate_admission_letter(user, profile, {
                    'enrollments': enrollment_data,
                    'total_payment': float(calculated_price),
                }, payment_url=payment_url)
                
                profile.admission_letter = letter_path
                profile.save()
                
                send_admission_letter_email(user, profile)
            except Exception as doc_err:
                logger.warning("Non-critical error generating instant admission docs: %s", doc_err)

            # In-app notifications for Student, Tutor and Admin
            try:
                from accounts.models import Notification
                student_name = user.get_full_name() or user.username
                tutor_name = final_tutor.get_full_name() if final_tutor else "Assigned Tutor"

                Notification.create(
                    user=user,
                    title="Registration Complete — Pending Tuition Payment",
                    message=f"Welcome to Hidayah! Your booking for {enrolled_course_str} with {tutor_name} has been placed. Status: Pending Payment (₦{calculated_price:,.2f}). Please pay to proceed to scheduling.",
                    link=f"/payment?booking_id={booking.id}"
                )
                if final_tutor:
                    Notification.create(
                        user=final_tutor,
                        title="New Student Registration (Pending Payment)",
                        message=f"{student_name} registered for {enrolled_course_str} with you (Pending Payment).",
                        link="/tutor/requests"
                    )
                Notification.notify_admins(
                    title="New Student Registered (Pending Payment)",
                    message=f"New student {student_name} registered for {enrolled_course_str} (Tutor: {tutor_name}). Pending payment of ₦{calculated_price:,.2f}.",
                    link="/admin/bookings"
                )
            except Exception as ne:
                logger.warning("Notification error on student registration: %s", ne)

            return user
        except serializers.ValidationError:
            raise
        except Exception as e:
            import traceback
            trace_err = traceback.format_exc()
            logger.exception("Registration failed")
            # Identify specific constraint errors
            if "unique constraint" in str(e).lower() or "already exists" in str(e).lower():
                 raise serializers.ValidationError({"error": f"Database Conflict: {str(e)}"})
            raise serializers.ValidationError({"error": f"Server Error during profiling: {str(e)}", "trace": trace_err[:500]})

        # Generate Admission Letter PDF with payment details
        # SKIPPED: Moved to Admin Approval Step (ApproveStudentView)
        # from core.utils.pdf_generator import generate_admission_letter
        # try:
        #     letter_path = generate_admission_letter(user, profile, {
        #         'registration_fee': float(registration_fee),
        #         'maintenance_fee': float(maintenance_fee),
        #         'materials_fee': float(materials_fee),
        #         'first_month_tuition': float(first_month_tuition),
        #         'first_payment': float(first_payment),
        #         'hourly_rate': float(pricing.hourly_rate),
        #         'hours_per_week': hours_per_week,
        #         'days_per_week': days_per_week,
        #     })
        #     profile.admission_letter = letter_path
        #     profile.save()
            
        #     # Send admission letter email immediately
        #     # from applications.email_service import send_admission_letter_email
        #     # try:
        #     #     send_admission_letter_email(user, profile)
        #     # except Exception as email_err:
        #     #     print(f"Error sending admission email: {email_err}")
                
        # except Exception as e:
        #     print(f"Error generating PDF: {e}")
        
        return user
