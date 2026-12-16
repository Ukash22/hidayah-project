# type: ignore
# pyre-ignore-all-errors
# pylint: disable=import-error
import logging
logger = logging.getLogger(__name__)

from rest_framework import viewsets, status, permissions
from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework.views import APIView
from .models import AIGeneratedQuestion, PracticeSet
from .services import generate_ai_questions
from programs.models import Subject
from students.models import StudentProfile


class AIQuestionViewSet(viewsets.ViewSet):
    
    @action(detail=False, methods=['post'])
    def generate(self, request):
        user = request.user
        if not user.is_authenticated:
            return Response({'error': 'Unauthorized'}, status=status.HTTP_401_UNAUTHORIZED)
            
        if not user.is_staff and getattr(user, 'role', '') == 'STUDENT':
            try:
                profile = StudentProfile.objects.get(user=user)
                from django.conf import settings as _s
                if profile.wallet_balance < _s.MIN_WALLET_BALANCE_FOR_AI:
                    return Response({'error': f'Insufficient wallet balance to access AI tools. Minimum NGN {int(_s.MIN_WALLET_BALANCE_FOR_AI):,} required.'}, status=status.HTTP_402_PAYMENT_REQUIRED)
            except StudentProfile.DoesNotExist:
                return Response({'error': 'Student profile not found'}, status=status.HTTP_404_NOT_FOUND)
                
        subject_id = request.data.get('subject_id')
        exam_type = request.data.get('exam_type')
        year_range = request.data.get('year_range') or '2020-2025'
        num_questions = request.data.get('num_questions', 10)
        topic = (request.data.get('topic') or '').strip()
        
        if not all([subject_id, exam_type]):
            return Response({'error': 'Please select a subject and exam type.'}, status=status.HTTP_400_BAD_REQUEST)
            
        try:
            subject = Subject.objects.get(id=subject_id)
            recent_records = AIGeneratedQuestion.objects.filter(
                subject=subject, exam_type=exam_type, year_range=year_range
            ).order_by('-created_at')[:3]
            exclude_texts = []
            for rec in recent_records:
                if isinstance(rec.content, list):
                    for item in rec.content:
                        if isinstance(item, dict) and item.get('text'):
                            exclude_texts.append(item['text'])

            questions = generate_ai_questions(
                subject.name,
                exam_type,
                year_range,
                num_questions=num_questions,
                topic=topic,
                exclude_texts=exclude_texts,
            )
            
            # Optionally store it
            ai_record = AIGeneratedQuestion.objects.create(
                subject=subject,
                exam_type=exam_type,
                year_range=year_range,
                content=questions
            )
            
            return Response({
                'id': ai_record.id,
                'questions': questions
            }, status=status.HTTP_201_CREATED)
            
        except Subject.DoesNotExist:
            return Response({'error': 'Subject not found'}, status=status.HTTP_404_NOT_FOUND)
        except Exception:
            logger.exception("AI question generation failed")
            return Response({'error': 'Question generation failed. Please try again.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class PracticeSetView(APIView):
    """GET /api/ai/practice-sets/         — list own sets
       POST /api/ai/practice-sets/        — save a new set
       DELETE /api/ai/practice-sets/<id>/ — delete own set
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        sets = PracticeSet.objects.filter(owner=request.user)
        data = [
            {
                'id': s.id,
                'title': s.title,
                'subject_name': s.subject_name,
                'exam_type': s.exam_type,
                'question_count': len(s.questions) if isinstance(s.questions, list) else 0,
                'questions': s.questions,
                'created_at': s.created_at,
            }
            for s in sets
        ]
        return Response(data)

    def post(self, request):
        title = (request.data.get('title') or '').strip()
        questions = request.data.get('questions')
        if not title:
            return Response({'error': 'title is required.'}, status=400)
        if not questions or not isinstance(questions, list):
            return Response({'error': 'questions must be a non-empty list.'}, status=400)
        ps = PracticeSet.objects.create(
            owner=request.user,
            title=title,
            subject_name=request.data.get('subject_name', ''),
            exam_type=request.data.get('exam_type', ''),
            questions=questions,
        )
        return Response({'id': ps.id, 'title': ps.title}, status=201)

    def delete(self, request, pk=None):
        try:
            ps = PracticeSet.objects.get(pk=pk, owner=request.user)
            ps.delete()
            return Response(status=204)
        except PracticeSet.DoesNotExist:
            return Response({'error': 'Not found.'}, status=404)


class QuranTranscribeView(APIView):
    """POST /api/ai/quran-transcribe/
    Transcribes recorded Arabic Quran recitation audio using OpenAI Whisper
    or Google Gemini as a reliable fallback for mobile browsers/WebViews
    where Web Speech API is unavailable or locked.
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        import os
        import base64
        import tempfile
        import requests as http_requests

        audio_file = request.FILES.get('audio')
        if not audio_file:
            return Response({'error': 'No audio file provided.'}, status=status.HTTP_400_BAD_REQUEST)

        openai_key = os.getenv('OPENAI_API_KEY')
        gemini_key = os.getenv('GEMINI_API_KEY') or os.getenv('GOOGLE_API_KEY')
        groq_key = os.getenv('GROQ_API_KEY')
        if not openai_key and not gemini_key and not groq_key:
            return Response(
                {'transcript': '', 'available': False, 'error': 'Speech transcription key not configured.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        content_type = (audio_file.content_type or 'audio/webm').split(';')[0].strip().lower()

        if groq_key:
            try:
                audio_file.seek(0)
                ext = 'm4a' if ('mp4' in content_type or 'm4a' in content_type) else ('ogg' if 'ogg' in content_type else 'webm')
                resp = http_requests.post(
                    'https://api.groq.com/openai/v1/audio/transcriptions',
                    headers={'Authorization': f'Bearer {groq_key}'},
                    files={'file': (f'recitation.{ext}', audio_file.read(), content_type)},
                    data={
                        'model': 'whisper-large-v3',
                        'language': 'ar',
                        'prompt': 'تلاوة القرآن الكريم بالتشكيل والحركات. اكتب ما يُنطق بدقة.',
                    },
                    timeout=20,
                )
                if resp.ok:
                    text = (resp.json().get('text') or '').strip()
                    if text:
                        return Response({'transcript': text, 'available': True})
            except Exception as exc:
                logger.warning("Groq Whisper transcription failed: %s", exc)

        if openai_key:
            tmp_path = None
            try:
                from openai import OpenAI
                suffix = '.webm'
                if 'mp4' in content_type or 'm4a' in content_type:
                    suffix = '.m4a'
                elif 'ogg' in content_type:
                    suffix = '.ogg'
                elif 'wav' in content_type:
                    suffix = '.wav'

                with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
                    for chunk in audio_file.chunks():
                        tmp.write(chunk)
                    tmp_path = tmp.name

                client = OpenAI(api_key=openai_key)
                with open(tmp_path, 'rb') as f:
                    result = client.audio.transcriptions.create(
                        model='whisper-1',
                        file=f,
                        language='ar',
                        prompt='بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ قُلْ هُوَ اللَّهُ أَحَدٌ تَبَارَكَ الَّذِي بِيَدِهِ الْمُلْكُ',
                    )
                transcript = getattr(result, 'text', '') or ''
                if transcript.strip():
                    return Response({'transcript': transcript.strip(), 'available': True})
            except Exception as exc:
                logger.warning("OpenAI Whisper transcription failed: %s", exc)
            finally:
                if tmp_path and os.path.exists(tmp_path):
                    try:
                        os.remove(tmp_path)
                    except OSError:
                        pass

        if gemini_key:
            try:
                audio_file.seek(0)
                audio_b64 = base64.b64encode(audio_file.read()).decode('utf-8')
                gemini_url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={gemini_key}"
                payload = {
                    "contents": [{
                        "parts": [
                            {"text": "Transcribe EVERY Arabic word spoken in this entire audio recording literally with full Arabic Harakaat/Tashkeel (Fatha, Kasra, Damma, Sukun, Shaddah). Do NOT auto-correct pronunciation mistakes or missing words; write exactly what the speaker pronounced. Output Arabic text only."},
                            {"inline_data": {"mime_type": content_type, "data": audio_b64}}
                        ]
                    }]
                }
                resp = http_requests.post(gemini_url, json=payload, timeout=20)
                if resp.ok:
                    data = resp.json()
                    text = data.get('candidates', [{}])[0].get('content', {}).get('parts', [{}])[0].get('text', '')
                    return Response({'transcript': text.strip(), 'available': True})
            except Exception as exc:
                logger.warning("Gemini Quran transcription failed: %s", exc)

        return Response(
            {'transcript': '', 'available': False, 'error': 'Transcription failed.'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

