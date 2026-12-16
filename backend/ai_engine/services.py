# type: ignore
# pyre-ignore-all-errors
# pylint: skip-file
import json
import logging
import os
import random
import re

import requests
from openai import OpenAI

logger = logging.getLogger(__name__)

EXAM_DESCRIPTIONS = {
    "JAMB": "JAMB UTME (Nigeria university entrance)",
    "WAEC": "WAEC WASSCE (West African Senior School Certificate)",
    "NECO": "NECO SSCE (Nigeria Senior School Certificate)",
    "IGCSE": "Cambridge IGCSE (International General Certificate of Secondary Education)",
    "O_LEVEL": "Cambridge O Level",
    "A_LEVEL": "Cambridge International AS & A Level",
    "GCSE": "UK GCSE",
    "IB": "IB Diploma / MYP (International Baccalaureate)",
    "SAT": "SAT (College Board)",
    "IELTS": "IELTS Academic",
    "TOEFL": "TOEFL iBT",
}


def _extract_json_array(raw_text):
    if not raw_text:
        return None
    text = raw_text.strip()
    if text.startswith("```json"):
        text = text[7:]
    elif text.startswith("```"):
        text = text[3:]
    if text.endswith("```"):
        text = text[:-3]
    text = text.strip()

    try:
        parsed = json.loads(text)
        if isinstance(parsed, list):
            return parsed
    except Exception:
        pass

    match = re.search(r"\[[\s\S]*\]", text)
    if match:
        try:
            parsed = json.loads(match.group(0))
            if isinstance(parsed, list):
                return parsed
        except Exception:
            pass
    return None


def _normalize_questions(questions):
    normalized = []
    for idx, q in enumerate(questions or []):
        if not isinstance(q, dict):
            continue
        text = str(q.get("text") or q.get("question") or "").strip()
        options = q.get("options") or []
        if not text or not isinstance(options, list) or len(options) < 4:
            continue
        ans = str(q.get("answer") or "A").strip().upper()[:1]
        if ans not in ("A", "B", "C", "D"):
            ans = "A"
        normalized.append({
            "id": len(normalized) + 1,
            "text": text,
            "options": [str(o) for o in options[:4]],
            "answer": ans,
            "explanation": str(q.get("explanation") or "").strip(),
        })
    return normalized


def _build_dynamic_fallback_questions(subject_name, exam_type, year_range, num_questions, topic="", exclude_texts=None):
    """Generate fresh, non-constant fallback questions with randomized numbers/topics when AI keys are unavailable."""
    exclude_set = {str(t).strip().lower() for t in (exclude_texts or []) if t}
    subj_lower = str(subject_name or "").lower()
    yr = str(year_range or "2024")
    ex = str(exam_type or "EXAM")
    dynamic = []

    if "math" in subj_lower:
        for _ in range(8):
            a = random.randint(2, 9)
            b = random.randint(1, 15)
            x_ans = random.randint(2, 12)
            rhs = a * x_ans + b
            opts = [str(x_ans), str(x_ans + 2), str(max(1, x_ans - 1)), str(x_ans + 4)]
            random.shuffle(opts)
            ans_letter = ["A", "B", "C", "D"][opts.index(str(x_ans))]
            dynamic.append({
                "text": f"[{ex} {yr}] Solve for x: {a}x + {b} = {rhs}.",
                "options": opts,
                "answer": ans_letter,
                "explanation": f"Subtract {b} to get {a}x = {rhs - b}, then divide by {a} so x = {x_ans}.",
            })
            c1 = random.randint(2, 6)
            c2 = random.randint(1, 9)
            grad = c1
            opts_g = [str(grad), str(c2), str(-grad), str(grad + c2)]
            random.shuffle(opts_g)
            ans_g = ["A", "B", "C", "D"][opts_g.index(str(grad))]
            dynamic.append({
                "text": f"[{ex} {yr}] Find the gradient of the straight line y = {c1}x + {c2}.",
                "options": opts_g,
                "answer": ans_g,
                "explanation": f"In y = mx + c, the coefficient of x is the gradient m = {grad}.",
            })
    elif "phys" in subj_lower:
        for _ in range(6):
            m = random.randint(2, 10)
            v = random.randint(2, 8)
            ke = int(0.5 * m * v * v) if (m * v * v) % 2 == 0 else round(0.5 * m * v * v, 1)
            opts = [f"{ke} J", f"{m * v} J", f"{ke + 4} J", f"{max(1, ke - 3)} J"]
            random.shuffle(opts)
            ans_letter = ["A", "B", "C", "D"][opts.index(f"{ke} J")]
            dynamic.append({
                "text": f"[{ex} {yr}] Calculate the kinetic energy of a {m} kg object moving at {v} m/s.",
                "options": opts,
                "answer": ans_letter,
                "explanation": f"KE = 1/2 × m × v^2 = 0.5 × {m} × {v}^2 = {ke} J.",
            })
            i_cur = random.randint(2, 9)
            r_res = random.randint(2, 12)
            volts = i_cur * r_res
            opts_v = [f"{volts} V", f"{i_cur + r_res} V", f"{volts + 5} V", f"{max(1, volts - 4)} V"]
            random.shuffle(opts_v)
            ans_v = ["A", "B", "C", "D"][opts_v.index(f"{volts} V")]
            dynamic.append({
                "text": f"[{ex} {yr}] A current of {i_cur} A flows through a {r_res} Ω resistor. Find the potential difference.",
                "options": opts_v,
                "answer": ans_v,
                "explanation": f"By Ohm's law, V = I × R = {i_cur} × {r_res} = {volts} V.",
            })

    random.shuffle(dynamic)
    filtered = [q for q in dynamic if q["text"].strip().lower() not in exclude_set]
    return filtered[:num_questions]


def generate_ai_questions(subject_name, exam_type, year_range, num_questions=10, topic="", exclude_texts=None):
    """
    Generate year-specific, non-repeating multiple-choice questions using OpenAI, Google Gemini,
    or Groq, falling back to a dynamic + curated bank when no AI key is configured.
    """
    num_questions = max(5, min(int(num_questions or 10), 20))
    exam_desc = EXAM_DESCRIPTIONS.get(str(exam_type or "").upper(), exam_type or "Academic")
    yr_label = str(year_range or "2024").strip()
    topic_clause = f" Focus specifically on the topic: '{topic}'." if topic else ""
    nonce = random.randint(10000, 99999)
    exclude_list = [str(t).strip() for t in (exclude_texts or []) if t][:15]
    avoid_clause = (
        f" Do NOT repeat or paraphrase any of these previously asked questions: {json.dumps(exclude_list)}."
        if exclude_list else ""
    )

    prompt = (
        f"You are an official chief examiner for {exam_desc}. "
        f"Generate {num_questions} authentic, varied multiple-choice questions for '{subject_name}' "
        f"specifically matching the {yr_label} {exam_type} examination syllabus, difficulty, and paper style "
        f"(Session variation #{nonce}).{topic_clause}{avoid_clause} "
        f"Each question must be unique, clearly phrased, have exactly 4 distinct options and 1 unambiguous correct answer ('A', 'B', 'C', or 'D'), "
        f"plus a concise 1-sentence explanation referencing {exam_type} {yr_label}. "
        f"Output ONLY a valid JSON array with no markdown or extra text: "
        f'[{{"text": "...", "options": ["...", "...", "...", "..."], "answer": "B", "explanation": "..."}}].'
    )

    # 1. Try OpenAI
    openai_key = os.getenv("OPENAI_API_KEY")
    if openai_key:
        try:
            client = OpenAI(api_key=openai_key)
            response = client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {"role": "system", "content": "You are an expert exam question setter. Output valid JSON array only."},
                    {"role": "user", "content": prompt},
                ],
                temperature=0.95,
                timeout=30,
            )
            parsed = _extract_json_array(response.choices[0].message.content)
            cleaned = _normalize_questions(parsed)
            if cleaned:
                return cleaned[:num_questions]
        except Exception as e:
            logger.warning("OpenAI AI question generation failed: %s", e)

    # 2. Try Google Gemini
    gemini_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
    if gemini_key:
        try:
            resp = requests.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={gemini_key}",
                json={
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {"temperature": 0.7},
                },
                timeout=30,
            )
            if resp.ok:
                data = resp.json()
                raw_text = (
                    data.get("candidates", [{}])[0]
                    .get("content", {})
                    .get("parts", [{}])[0]
                    .get("text", "")
                )
                parsed = _extract_json_array(raw_text)
                cleaned = _normalize_questions(parsed)
                if cleaned:
                    return cleaned[:num_questions]
        except Exception as e:
            logger.warning("Gemini AI question generation failed: %s", e)

    # 3. Try Groq
    groq_key = os.getenv("GROQ_API_KEY")
    if groq_key:
        try:
            resp = requests.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization": f"Bearer {groq_key}", "Content-Type": "application/json"},
                json={
                    "model": "llama-3.3-70b-versatile",
                    "messages": [
                        {"role": "system", "content": "You are an expert exam question setter. Output valid JSON array only."},
                        {"role": "user", "content": prompt},
                    ],
                    "temperature": 0.7,
                },
                timeout=30,
            )
            if resp.ok:
                raw_text = resp.json()["choices"][0]["message"]["content"]
                parsed = _extract_json_array(raw_text)
                cleaned = _normalize_questions(parsed)
                if cleaned:
                    return cleaned[:num_questions]
        except Exception as e:
            logger.warning("Groq AI question generation failed: %s", e)

    # 4. Dynamic + curated multi-subject fallback bank (never constant)
    dynamic_qs = _build_dynamic_fallback_questions(
        subject_name, exam_type, yr_label, num_questions, topic=topic, exclude_texts=exclude_texts
    )
    subjects_map = {
        "Mathematics": [
            {"text": "Find the value of x if log10(x) = 2.", "options": ["10", "100", "2", "1"], "answer": "B", "explanation": "log10(x) = 2 means x = 10^2 = 100."},
            {"text": "Solve: 2x - 3 > 5.", "options": ["x > 1", "x > 4", "x < 4", "x > 8"], "answer": "B", "explanation": "Adding 3 gives 2x > 8, so x > 4."},
            {"text": "What is the gradient of the line y = 3x + 5?", "options": ["5", "3", "-3", "0"], "answer": "B", "explanation": "In y = mx + c, m = 3 is the gradient."},
            {"text": "Find the 5th term of the geometric sequence 2, 4, 8, 16, ...", "options": ["20", "24", "32", "64"], "answer": "C", "explanation": "Each term is multiplied by 2; 16 × 2 = 32."},
            {"text": "Differentiate y = 4x^3 with respect to x.", "options": ["12x^2", "4x^2", "12x^3", "x^4"], "answer": "A", "explanation": "Using the power rule: d/dx(4x^3) = 4 × 3x^2 = 12x^2."},
            {"text": "What is the sum of interior angles of a pentagon?", "options": ["360°", "540°", "720°", "180°"], "answer": "B", "explanation": "(n - 2) × 180° = (5 - 2) × 180° = 540°."},
            {"text": "If sin(θ) = 3/5 for an acute angle θ, what is cos(θ)?", "options": ["4/5", "3/4", "5/4", "1/5"], "answer": "A", "explanation": "By Pythagoras (3-4-5 triangle), cos(θ) = 4/5."},
            {"text": "Factorize x^2 - 9.", "options": ["(x - 3)^2", "(x + 3)^2", "(x - 3)(x + 3)", "(x - 9)(x + 1)"], "answer": "C", "explanation": "Difference of two squares: a^2 - b^2 = (a - b)(a + b)."},
        ],
        "English": [
            {"text": "Choose the most suitable option: 'The man was ______ of murder.'", "options": ["accused", "charged", "convicted", "sentenced"], "answer": "A", "explanation": "'Accused' is followed by 'of'; 'charged' takes 'with'."},
            {"text": "What is the antonym of 'Obscure'?", "options": ["Hidden", "Clear", "Vague", "Dark"], "answer": "B", "explanation": "'Obscure' means unclear or hidden; its opposite is 'Clear'."},
            {"text": "Select the correctly spelled word.", "options": ["Questionaire", "Questionnaire", "Questionairre", "Questonnaire"], "answer": "B", "explanation": "'Questionnaire' is spelled with double 'n'."},
            {"text": "Identify the figure of speech: 'The wind whispered through the trees.'", "options": ["Simile", "Metaphor", "Personification", "Hyperbole"], "answer": "C", "explanation": "Giving human action ('whispered') to wind is personification."},
            {"text": "Neither the teacher nor the students ______ present.", "options": ["was", "were", "is", "has been"], "answer": "B", "explanation": "With 'neither...nor', the verb agrees with the nearer plural subject 'students'."},
            {"text": "What does the idiom 'burn the midnight oil' mean?", "options": ["Waste fuel", "Work late into the night", "Start a fire", "Wake up early"], "answer": "B", "explanation": "It means studying or working late at night."},
        ],
        "Physics": [
            {"text": "Newton's first law of motion is also known as the law of ______.", "options": ["Acceleration", "Inertia", "Action", "Gravity"], "answer": "B", "explanation": "It describes inertia: resistance to change in motion."},
            {"text": "The SI unit of electric current is ______.", "options": ["Volt", "Ohm", "Ampere", "Watt"], "answer": "C", "explanation": "Current is measured in Amperes (A)."},
            {"text": "Light travels fastest in ______.", "options": ["Water", "Glass", "Vacuum", "Air"], "answer": "C", "explanation": "Light reaches maximum speed c ≈ 3×10^8 m/s in a vacuum."},
            {"text": "What is the kinetic energy of a 2 kg mass moving at 3 m/s?", "options": ["6 J", "9 J", "12 J", "18 J"], "answer": "B", "explanation": "KE = 1/2 m v^2 = 0.5 × 2 × 9 = 9 J."},
            {"text": "Which wave type CANNOT travel through a vacuum?", "options": ["X-rays", "Radio waves", "Sound waves", "Light waves"], "answer": "C", "explanation": "Sound is a mechanical wave requiring a medium."},
            {"text": "Ohm's law states that V equals ______.", "options": ["I / R", "I × R", "R / I", "I^2 × R"], "answer": "B", "explanation": "Potential difference V = I × R at constant temperature."},
        ],
        "Chemistry": [
            {"text": "Which of these is a noble gas?", "options": ["Oxygen", "Nitrogen", "Neon", "Chlorine"], "answer": "C", "explanation": "Neon (Group 18) is an inert noble gas."},
            {"text": "The atomic number of Carbon is ______.", "options": ["12", "6", "14", "8"], "answer": "B", "explanation": "Carbon has 6 protons, so its atomic number is 6."},
            {"text": "Ethanoic acid is commonly known as ______.", "options": ["Formic acid", "Acetic acid", "Citric acid", "Hydrochloric acid"], "answer": "B", "explanation": "Ethanoic acid (CH3COOH) is acetic acid, found in vinegar."},
            {"text": "What is the pH of a neutral aqueous solution at 25°C?", "options": ["0", "5", "7", "14"], "answer": "C", "explanation": "Pure water has a neutral pH of 7."},
            {"text": "Which gas turns limewater milky?", "options": ["Oxygen", "Hydrogen", "Carbon dioxide", "Nitrogen"], "answer": "C", "explanation": "CO2 reacts with Ca(OH)2 to form insoluble CaCO3 precipitate."},
        ],
        "Biology": [
            {"text": "The study of heredity and variation is called ______.", "options": ["Ecology", "Genetics", "Evolution", "Physiology"], "answer": "B", "explanation": "Genetics studies genes, heredity, and variation."},
            {"text": "Which organ pumps blood throughout the human body?", "options": ["Lungs", "Brain", "Heart", "Kidney"], "answer": "C", "explanation": "The heart circulates oxygenated and deoxygenated blood."},
            {"text": "The basic structural and functional unit of life is the ______.", "options": ["Tissue", "Organ", "Cell", "System"], "answer": "C", "explanation": "All living organisms are composed of cells."},
            {"text": "Which organelle is the site of aerobic respiration (ATP production)?", "options": ["Ribosome", "Mitochondrion", "Golgi body", "Lysosome"], "answer": "B", "explanation": "Mitochondria are the powerhouses of eukaryotic cells."},
            {"text": "Photosynthesis takes place primarily in the ______.", "options": ["Chloroplast", "Nucleus", "Vacuole", "Cell wall"], "answer": "A", "explanation": "Chlorophyll inside chloroplasts captures light energy."},
        ],
        "Islamic": [
            {"text": "How many pillars of Islam (Arkan al-Islam) are there?", "options": ["3", "5", "6", "7"], "answer": "B", "explanation": "Shahadah, Salah, Zakah, Sawm, and Hajj are the five pillars."},
            {"text": "Which Surah is known as the 'Heart of the Quran'?", "options": ["Surah Al-Fatihah", "Surah Yasin", "Surah Al-Ikhlas", "Surah Al-Mulk"], "answer": "B", "explanation": "Hadith traditions describe Surah Yasin as the heart of the Quran."},
            {"text": "In Tajweed, 'Idgham' means ______.", "options": ["Clear pronunciation", "Merging two letters", "Echoing sound", "Nasalization only"], "answer": "B", "explanation": "Idgham merges a non-voweled letter into the following voweled letter."},
            {"text": "Which prayer is performed before sunrise?", "options": ["Dhuhr", "Asr", "Fajr", "Maghrib"], "answer": "C", "explanation": "Fajr is the dawn prayer before sunrise."},
            {"text": "What is the minimum percentage generally given for Zakah on eligible savings held for a lunar year?", "options": ["1%", "2.5%", "5%", "10%"], "answer": "B", "explanation": "Zakah on monetary wealth above Nisab is 2.5% (1/40)."},
        ],
        "Arabic": [
            {"text": "How many letters are in the Arabic alphabet?", "options": ["26", "28", "30", "32"], "answer": "B", "explanation": "Standard Arabic has 28 consonantal letters."},
            {"text": "What does the Arabic word 'Kitab' (كتاب) mean?", "options": ["Pen", "Book", "School", "House"], "answer": "B", "explanation": "Kitab means book; Qalam means pen."},
            {"text": "Which Harakah (vowel mark) produces the short 'u' sound?", "options": ["Fathah", "Kasrah", "Dammah", "Sukun"], "answer": "C", "explanation": "Dammah (ُ) gives the short 'u' sound."},
            {"text": "In Arabic grammar (Nahw), a nominal sentence starting with a noun is called ______.", "options": ["Jumlah Fi'liyyah", "Jumlah Ismiyyah", "Harf Jarr", "Maf'ul Bih"], "answer": "B", "explanation": "Jumlah Ismiyyah begins with a Mubtada (noun subject)."},
        ],
        "Computer": [
            {"text": "What does CPU stand for?", "options": ["Central Process Unit", "Central Processing Unit", "Computer Personal Unit", "Core Program Unit"], "answer": "B", "explanation": "CPU stands for Central Processing Unit."},
            {"text": "Which binary number equals decimal 10?", "options": ["1001", "1010", "1100", "1110"], "answer": "B", "explanation": "1×8 + 0×4 + 1×2 + 0×1 = 10."},
            {"text": "Which data structure operates on a LIFO (Last-In, First-Out) principle?", "options": ["Queue", "Stack", "Linked List", "Tree"], "answer": "B", "explanation": "A Stack pushes and pops from the top (LIFO)."},
            {"text": "Which protocol secures HTTP traffic using TLS/SSL?", "options": ["FTP", "SSH", "HTTPS", "SMTP"], "answer": "C", "explanation": "HTTPS encrypts HTTP traffic over TLS."},
        ],
    }

    # Match exact or substring subject name (e.g. "Cambridge IGCSE Mathematics" -> "Mathematics")
    matched_bank = None
    subj_lower = str(subject_name or "").lower()
    for key, qlist in subjects_map.items():
        if key.lower() in subj_lower:
            matched_bank = list(qlist)
            break
    if not matched_bank:
        # Combine general academic questions if subject isn't in the static map
        matched_bank = list(subjects_map["Mathematics"][:3] + subjects_map["English"][:3] + subjects_map["Physics"][:2])

    exclude_set = {str(t).strip().lower() for t in (exclude_texts or []) if t}
    fresh_static = [q for q in matched_bank if q["text"].strip().lower() not in exclude_set]
    pool = dynamic_qs + (fresh_static if fresh_static else matched_bank)
    random.shuffle(pool)
    questions = pool[:num_questions]
    for idx, q in enumerate(questions):
        q = dict(q)
        q["id"] = idx + 1
        q["year"] = yr_label
        questions[idx] = q
    return questions
