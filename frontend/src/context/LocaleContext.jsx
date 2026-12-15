import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';

export const LANGUAGES = [
    { code: 'en', label: 'English', native: 'English', flag: '🇬🇧', dir: 'ltr' },
    { code: 'ar', label: 'Arabic', native: 'العربية', flag: '🇸🇦', dir: 'rtl' },
    { code: 'fr', label: 'French', native: 'Français', flag: '🇫🇷', dir: 'ltr' },
    { code: 'es', label: 'Spanish', native: 'Español', flag: '🇪🇸', dir: 'ltr' },
    { code: 'ur', label: 'Urdu', native: 'اردو', flag: '🇵🇰', dir: 'rtl' },
    { code: 'ha', label: 'Hausa', native: 'Hausa', flag: '🇳🇬', dir: 'ltr' },
    { code: 'tr', label: 'Turkish', native: 'Türkçe', flag: '🇹🇷', dir: 'ltr' },
    { code: 'ms', label: 'Malay', native: 'Bahasa Melayu', flag: '🇲🇾', dir: 'ltr' },
    { code: 'de', label: 'German', native: 'Deutsch', flag: '🇩🇪', dir: 'ltr' },
    { code: 'pt', label: 'Portuguese', native: 'Português', flag: '🇵🇹', dir: 'ltr' },
];

export const COMMON_TIMEZONES = [
    { value: 'Africa/Lagos', label: 'Nigeria / West Africa (WAT)', offset: 'UTC+1' },
    { value: 'Europe/London', label: 'United Kingdom (London / GMT/BST)', offset: 'UTC+0/+1' },
    { value: 'America/New_York', label: 'US Eastern (New York / EST/EDT)', offset: 'UTC-5/-4' },
    { value: 'America/Chicago', label: 'US Central (Chicago / CST/CDT)', offset: 'UTC-6/-5' },
    { value: 'America/Los_Angeles', label: 'US Pacific (Los Angeles / PST/PDT)', offset: 'UTC-8/-7' },
    { value: 'America/Toronto', label: 'Canada Eastern (Toronto)', offset: 'UTC-5/-4' },
    { value: 'Asia/Riyadh', label: 'Saudi Arabia (Riyadh / AST)', offset: 'UTC+3' },
    { value: 'Asia/Dubai', label: 'UAE (Dubai / GST)', offset: 'UTC+4' },
    { value: 'Asia/Qatar', label: 'Qatar (Doha / AST)', offset: 'UTC+3' },
    { value: 'Asia/Karachi', label: 'Pakistan (Karachi / PKT)', offset: 'UTC+5' },
    { value: 'Asia/Kuala_Lumpur', label: 'Malaysia (Kuala Lumpur / MYT)', offset: 'UTC+8' },
    { value: 'Europe/Paris', label: 'Central Europe (Paris / Berlin / CET)', offset: 'UTC+1/+2' },
    { value: 'Europe/Istanbul', label: 'Turkey (Istanbul / TRT)', offset: 'UTC+3' },
    { value: 'Africa/Cairo', label: 'Egypt (Cairo / EET)', offset: 'UTC+2' },
    { value: 'Africa/Johannesburg', label: 'South Africa (Johannesburg / SAST)', offset: 'UTC+2' },
    { value: 'Australia/Sydney', label: 'Australia Eastern (Sydney / AEST)', offset: 'UTC+10/+11' },
    { value: 'UTC', label: 'Coordinated Universal Time (UTC)', offset: 'UTC+0' },
];

export const COUNTRY_TO_TIMEZONE = {
    'Nigeria': 'Africa/Lagos',
    'Ghana': 'UTC',
    'United Kingdom': 'Europe/London',
    'United States': 'America/New_York',
    'Canada': 'America/Toronto',
    'Saudi Arabia': 'Asia/Riyadh',
    'United Arab Emirates': 'Asia/Dubai',
    'UAE': 'Asia/Dubai',
    'Qatar': 'Asia/Qatar',
    'Kuwait': 'Asia/Riyadh',
    'Pakistan': 'Asia/Karachi',
    'Malaysia': 'Asia/Kuala_Lumpur',
    'Egypt': 'Africa/Cairo',
    'South Africa': 'Africa/Johannesburg',
    'France': 'Europe/Paris',
    'Germany': 'Europe/Paris',
    'Turkey': 'Europe/Istanbul',
    'Australia': 'Australia/Sydney',
};

export const INTERNATIONAL_COUNTRIES = [
    'Nigeria',
    'United Kingdom',
    'United States',
    'Canada',
    'Saudi Arabia',
    'United Arab Emirates',
    'Qatar',
    'Kuwait',
    'Pakistan',
    'Malaysia',
    'Egypt',
    'Ghana',
    'South Africa',
    'France',
    'Germany',
    'Turkey',
    'Australia',
    'Other',
];

export const getCurrencyForCountry = (country) => {
    if (!country) return 'NGN';
    return String(country).trim().toLowerCase() === 'nigeria' ? 'NGN' : 'USD';
};

export const DEFAULT_NGN_PER_USD = 1600;

const TRANSLATIONS = {
    en: {
        brandSub: 'International Tutor Platform',
        navHome: 'Home',
        navAbout: 'About',
        navTutors: 'Tutors',
        navExamPractice: 'Exam Practice',
        navAiHub: 'AI Hub',
        navTeach: 'Teach with Us',
        navLogin: 'Login',
        navFreeTrial: 'Free Trial',
        navPortal: 'My Portal',
        navLogout: 'Logout',
        menu: 'MENU',
        language: 'Language',
        timezone: 'Time Zone',
        currency: 'Currency',
        heroBadge: 'International Standards of Learning',
        heroTitlePrefix: 'Global Scholars for',
        heroTitleAccent: 'HIDAYAH International',
        heroSubtitle: 'Connect with expert tutors globally. Our international platform brings together Western Academic Excellence (Cambridge IGCSE, A-Level, IB, SAT) and Timeless Islamic Wisdom to your home.',
        heroCtaTrial: 'Apply for Free Trial Class',
        heroCtaCbt: 'HITIS CBT Center',
        heroNew: 'New',
        curriculumHeading: 'Structured',
        curriculumAccent: 'Cambridge, Western & Islamic Curriculum',
        curriculumEnd: 'for All',
        curriculumDesc: 'Our programs combine Cambridge International, global exam preparation, and authentic Islamic studies for students worldwide.',
        perHour: '/hr',
        localTimeLabel: 'Your Local Time',
        nigeriaNaira: 'Nigerian Naira (₦)',
        internationalUsd: 'US Dollar ($)',
    },
    ar: {
        brandSub: 'منصة تعليمية دولية',
        navHome: 'الرئيسية',
        navAbout: 'من نحن',
        navTutors: 'المعلمون',
        navExamPractice: 'التدريب على الاختبارات',
        navAiHub: 'مركز الذكاء الاصطناعي',
        navTeach: 'درّس معنا',
        navLogin: 'تسجيل الدخول',
        navFreeTrial: 'تجربة مجانية',
        navPortal: 'بوابتـي',
        navLogout: 'تسجيل الخروج',
        menu: 'القائمة',
        language: 'اللغة',
        timezone: 'المنطقة الزمنية',
        currency: 'العملة',
        heroBadge: 'معايير التعليم الدولية',
        heroTitlePrefix: 'علماء عالميون لمنصة',
        heroTitleAccent: 'هداية الدولية',
        heroSubtitle: 'تواصل مع معلمين خبراء حول العالم. تجمع منصتنا الدولية بين التميز الأكاديمي الغربي (كامبريدج IGCSE و A-Level و IB و SAT) والحكمة الإسلامية الأصيلة.',
        heroCtaTrial: 'سجل لحصة تجريبية مجانية',
        heroCtaCbt: 'مركز اختبارات HITIS',
        heroNew: 'جديد',
        curriculumHeading: 'مناهج منظمة',
        curriculumAccent: 'كامبريدج والعلوم الغربية والإسلامية',
        curriculumEnd: 'للجميع',
        curriculumDesc: 'تجمع برامجنا بين مناهج كامبريدج الدولية والتحضير للاختبارات العالمية والدراسات الإسلامية.',
        perHour: '/ساعة',
        localTimeLabel: 'توقيتك المحلي',
        nigeriaNaira: 'النايرا النيجيرية (₦)',
        internationalUsd: 'الدولار الأمريكي ($)',
    },
    fr: {
        brandSub: 'Plateforme Internationale de Tutorat',
        navHome: 'Accueil',
        navAbout: 'À propos',
        navTutors: 'Tuteurs',
        navExamPractice: 'Examens',
        navAiHub: 'Hub IA',
        navTeach: 'Enseigner',
        navLogin: 'Connexion',
        navFreeTrial: 'Essai Gratuit',
        navPortal: 'Mon Portail',
        navLogout: 'Déconnexion',
        menu: 'MENU',
        language: 'Langue',
        timezone: 'Fuseau horaire',
        currency: 'Devise',
        heroBadge: "Normes Internationales d'Apprentissage",
        heroTitlePrefix: 'Érudits Mondiaux pour',
        heroTitleAccent: 'HIDAYAH International',
        heroSubtitle: "Connectez-vous avec des tuteurs experts dans le monde entier. Excellence académique (Cambridge IGCSE, A-Level, IB, SAT) et savoir islamique authentique.",
        heroCtaTrial: "Demander un Cours d'Essai Gratuit",
        heroCtaCbt: 'Centre CBT HITIS',
        heroNew: 'Nouveau',
        curriculumHeading: 'Programme Structuré',
        curriculumAccent: 'Cambridge, Sciences & Études Islamiques',
        curriculumEnd: 'pour Tous',
        curriculumDesc: 'Nos programmes associent le cursus international Cambridge, la préparation aux examens mondiaux et les études islamiques.',
        perHour: '/h',
        localTimeLabel: 'Votre heure locale',
        nigeriaNaira: 'Naira nigérian (₦)',
        internationalUsd: 'Dollar américain ($)',
    },
    es: {
        brandSub: 'Plataforma Internacional de Tutoría',
        navHome: 'Inicio',
        navAbout: 'Nosotros',
        navTutors: 'Tutores',
        navExamPractice: 'Exámenes',
        navAiHub: 'Centro IA',
        navTeach: 'Enseña con Nosotros',
        navLogin: 'Iniciar Sesión',
        navFreeTrial: 'Prueba Gratis',
        navPortal: 'Mi Portal',
        navLogout: 'Cerrar Sesión',
        menu: 'MENÚ',
        language: 'Idioma',
        timezone: 'Zona horaria',
        currency: 'Moneda',
        heroBadge: 'Estándares Internacionales de Aprendizaje',
        heroTitlePrefix: 'Académicos Globales para',
        heroTitleAccent: 'HIDAYAH International',
        heroSubtitle: 'Conecta con tutores expertos en todo el mundo. Excelencia académica (Cambridge IGCSE, A-Level, IB, SAT) y sabiduría islámica en tu hogar.',
        heroCtaTrial: 'Solicitar Clase de Prueba Gratis',
        heroCtaCbt: 'Centro CBT HITIS',
        heroNew: 'Nuevo',
        curriculumHeading: 'Currículo Estructurado',
        curriculumAccent: 'Cambridge, Ciencias y Estudios Islámicos',
        curriculumEnd: 'para Todos',
        curriculumDesc: 'Nuestros programas combinan el currículo internacional Cambridge, preparación de exámenes globales y estudios islámicos.',
        perHour: '/h',
        localTimeLabel: 'Tu hora local',
        nigeriaNaira: 'Naira nigeriana (₦)',
        internationalUsd: 'Dólar estadounidense ($)',
    },
    ur: {
        brandSub: 'بین الاقوامی ٹیوٹر پلیٹ فارم',
        navHome: 'ہوم',
        navAbout: 'تعارف',
        navTutors: 'اساتذہ',
        navExamPractice: 'امتحانی مشق',
        navAiHub: 'اے آئی حب',
        navTeach: 'ہمارے ساتھ پڑھائیں',
        navLogin: 'لاگ ان',
        navFreeTrial: 'مفت ٹرائل',
        navPortal: 'میرا پورٹل',
        navLogout: 'لاگ آؤٹ',
        menu: 'مینو',
        language: 'زبان',
        timezone: 'ٹائم زون',
        currency: 'کرنسی',
        heroBadge: 'تعلیم کے بین الاقوامی معیارات',
        heroTitlePrefix: 'عالمی اساتذہ برائے',
        heroTitleAccent: 'ہدایہ انٹرنیشنل',
        heroSubtitle: 'دنیا بھر کے ماہر اساتذہ سے جڑیں۔ کیمبرج IGCSE، A-Level، IB، SAT اور اسلامی علوم کی معیاری تعلیم گھر بیٹھے حاصل کریں۔',
        heroCtaTrial: 'مفت ٹرائل کلاس کے لیے درخواست دیں',
        heroCtaCbt: 'HITIS سی بی ٹی سینٹر',
        heroNew: 'نیا',
        curriculumHeading: 'منظم نصاب',
        curriculumAccent: 'کیمبرج، جدید علوم اور اسلامیات',
        curriculumEnd: 'سب کے لیے',
        curriculumDesc: 'ہمارے پروگرام بین الاقوامی کیمبرج نصاب، عالمی امتحانات کی تیاری اور اسلامی تعلیمات کو یکجا کرتے ہیں۔',
        perHour: '/گھنٹہ',
        localTimeLabel: 'آپ کا مقامی وقت',
        nigeriaNaira: 'نائیجیرین نائرا (₦)',
        internationalUsd: 'امریکی ڈالر ($)',
    },
    ha: {
        brandSub: 'Dandalin Koyarwa na Duniya',
        navHome: 'Gida',
        navAbout: 'Game da Mu',
        navTutors: 'Malamai',
        navExamPractice: 'Gwajin Jarrabawa',
        navAiHub: 'Cibiyar AI',
        navTeach: 'Koyar da Mu',
        navLogin: 'Shiga',
        navFreeTrial: 'Gwaji Kyauta',
        navPortal: 'Shafina',
        navLogout: 'Fita',
        menu: 'MENU',
        language: 'Harshe',
        timezone: 'Yankin Lokaci',
        currency: 'Kuɗi',
        heroBadge: 'Ma’aunin Ilimi na Duniya',
        heroTitlePrefix: 'Malaman Duniya na',
        heroTitleAccent: 'HIDAYAH International',
        heroSubtitle: 'Haɗu da ƙwararrun malamai a duk faɗin duniya. Manhajar Cambridge (IGCSE, A-Level, IB, SAT) tare da ingantaccen ilimin Addinin Musulunci.',
        heroCtaTrial: 'Nemi Darasin Gwaji Kyauta',
        heroCtaCbt: 'Cibiyar CBT ta HITIS',
        heroNew: 'Sabon',
        curriculumHeading: 'Tsarin Karatu na',
        curriculumAccent: 'Cambridge, Kimiyya da Addinin Musulunci',
        curriculumEnd: 'ga Kowa',
        curriculumDesc: 'Shirye-shiryenmu sun haɗa manhajar Cambridge ta duniya, shirye-shiryen jarrabawa da ilimin Musulunci.',
        perHour: '/awa',
        localTimeLabel: 'Lokacinku na Gida',
        nigeriaNaira: 'Naira ta Najeriya (₦)',
        internationalUsd: 'Dalar Amurka ($)',
    },
};

// Patch DOM removeChild/insertBefore safely so Google Translate text wrapping never crashes React
if (typeof Node !== 'undefined' && !Node.prototype.__hidayahPatched) {
    Node.prototype.__hidayahPatched = true;
    const origRemoveChild = Node.prototype.removeChild;
    Node.prototype.removeChild = function (child) {
        if (child && child.parentNode !== this) {
            return child;
        }
        return origRemoveChild.apply(this, arguments);
    };
    const origInsertBefore = Node.prototype.insertBefore;
    Node.prototype.insertBefore = function (newNode, refNode) {
        if (refNode && refNode.parentNode !== this) {
            return newNode;
        }
        return origInsertBefore.apply(this, arguments);
    };
}

const detectBrowserTimezone = () => {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Lagos';
    } catch {
        return 'Africa/Lagos';
    }
};

const detectDefaultCurrency = (tz) => {
    try {
        const saved = localStorage.getItem('hidayah_currency');
        if (saved === 'NGN' || saved === 'USD') return saved;
    } catch {
        // ignore storage errors
    }
    return tz === 'Africa/Lagos' ? 'NGN' : 'USD';
};

const DAY_INDEX = {
    sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6,
};

// Convert a recurring weekly slot (e.g. "Monday" "16:00" in `fromTz`) to `toTz`
export const convertWeeklySlot = (dayName, timeStr, fromTz = 'Africa/Lagos', toTz = 'Africa/Lagos') => {
    if (!dayName || !timeStr) return { day: dayName || '', time: timeStr || '', label: `${dayName} ${timeStr}` };
    try {
        const [hh, mm] = String(timeStr).split(':').map(n => parseInt(n, 10));
        if (Number.isNaN(hh) || Number.isNaN(mm)) return { day: dayName, time: timeStr, label: `${dayName} ${timeStr}` };

        const targetDow = DAY_INDEX[String(dayName).trim().toLowerCase()];
        if (targetDow === undefined) return { day: dayName, time: timeStr, label: `${dayName} ${timeStr}` };

        // Pick a reference date in the current week matching targetDow
        const now = new Date();
        const diffDays = targetDow - now.getUTCDay();
        const refUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diffDays, hh, mm, 0));

        // Find the UTC instant whose wall-clock in `fromTz` equals `hh:mm` on `targetDow`
        const partsFrom = new Intl.DateTimeFormat('en-US', {
            timeZone: fromTz,
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', hour12: false,
        }).formatToParts(refUtc);
        const getPart = (parts, type) => parseInt(parts.find(p => p.type === type)?.value || '0', 10);
        const tzAsUtcMs = Date.UTC(
            getPart(partsFrom, 'year'),
            getPart(partsFrom, 'month') - 1,
            getPart(partsFrom, 'day'),
            getPart(partsFrom, 'hour') % 24,
            getPart(partsFrom, 'minute')
        );
        const offsetMs = tzAsUtcMs - refUtc.getTime();
        const exactInstant = new Date(refUtc.getTime() - offsetMs);

        const formattedDay = new Intl.DateTimeFormat('en-US', { timeZone: toTz, weekday: 'short' }).format(exactInstant);
        const formattedTime = new Intl.DateTimeFormat('en-US', {
            timeZone: toTz, hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
        }).format(exactInstant);

        return {
            day: formattedDay,
            time: formattedTime,
            label: `${formattedDay} ${formattedTime}`,
        };
    } catch {
        return { day: dayName, time: timeStr, label: `${dayName} ${timeStr}` };
    }
};

const triggerGoogleTranslate = (langCode) => {
    if (typeof document === 'undefined') return;
    try {
        const cookieVal = langCode === 'en' ? '/en/en' : `/en/${langCode}`;
        document.cookie = `googtrans=${cookieVal}; path=/`;
        if (window.location.hostname.includes('.')) {
            document.cookie = `googtrans=${cookieVal}; path=/; domain=${window.location.hostname}`;
        }
        const combo = document.querySelector('select.goog-te-combo');
        if (combo) {
            combo.value = langCode;
            combo.dispatchEvent(new Event('change'));
        }
    } catch {
        // ignore if translate script blocked/offline
    }
};

const LocaleContext = createContext(null);

export const LocaleProvider = ({ children }) => {
    const [language, setLanguageState] = useState(() => {
        try {
            return localStorage.getItem('hidayah_language') || 'en';
        } catch {
            return 'en';
        }
    });

    const [timezone, setTimezoneState] = useState(() => {
        try {
            return localStorage.getItem('hidayah_timezone') || detectBrowserTimezone();
        } catch {
            return detectBrowserTimezone();
        }
    });

    const [currency, setCurrencyState] = useState(() => detectDefaultCurrency(detectBrowserTimezone()));
    const [ngnPerUsd, setNgnPerUsd] = useState(DEFAULT_NGN_PER_USD);

    // Load hidden Google Translate element once so selecting any language translates the entire site
    useEffect(() => {
        if (typeof window === 'undefined' || document.getElementById('google-translate-script')) return;
        window.googleTranslateElementInit = () => {
            if (window.google?.translate?.TranslateElement) {
                new window.google.translate.TranslateElement(
                    {
                        pageLanguage: 'en',
                        includedLanguages: LANGUAGES.map(l => l.code).join(','),
                        autoDisplay: false,
                    },
                    'google_translate_element'
                );
                if (language !== 'en') {
                    setTimeout(() => triggerGoogleTranslate(language), 400);
                }
            }
        };
        const script = document.createElement('script');
        script.id = 'google-translate-script';
        script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
        script.async = true;
        document.body.appendChild(script);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const setLanguage = useCallback((code) => {
        const valid = LANGUAGES.some(l => l.code === code) ? code : 'en';
        setLanguageState(valid);
        try { localStorage.setItem('hidayah_language', valid); } catch {}
        triggerGoogleTranslate(valid);
    }, []);

    const setTimezone = useCallback((tz) => {
        if (!tz) return;
        setTimezoneState(tz);
        try { localStorage.setItem('hidayah_timezone', tz); } catch {}
    }, []);

    const setCurrency = useCallback((curr) => {
        const normalized = curr === 'USD' ? 'USD' : 'NGN';
        setCurrencyState(normalized);
        try { localStorage.setItem('hidayah_currency', normalized); } catch {}
    }, []);

    // Apply HTML lang & RTL/LTR direction whenever language changes
    useEffect(() => {
        const langObj = LANGUAGES.find(l => l.code === language) || LANGUAGES[0];
        document.documentElement.lang = langObj.code;
        document.documentElement.dir = langObj.dir;
    }, [language]);

    const t = useCallback((key, fallback) => {
        const dict = TRANSLATIONS[language] || TRANSLATIONS.en;
        return dict[key] || TRANSLATIONS.en[key] || fallback || key;
    }, [language]);

    const formatInTimezone = useCallback((dateInput, targetTz = timezone, options = {}) => {
        if (!dateInput) return '';
        try {
            const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
            if (Number.isNaN(d.getTime())) return String(dateInput);
            return new Intl.DateTimeFormat(language === 'ar' ? 'ar-SA' : 'en-US', {
                timeZone: targetTz,
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                timeZoneName: 'short',
                ...options,
            }).format(d);
        } catch {
            return String(dateInput);
        }
    }, [timezone, language]);

    const convertFromNgn = useCallback((ngnAmount, targetCurrency = currency) => {
        const num = parseFloat(String(ngnAmount ?? 0).replace(/[^0-9.-]/g, '')) || 0;
        if (targetCurrency === 'USD') {
            return Number((num / ngnPerUsd).toFixed(2));
        }
        return Math.round(num);
    }, [currency, ngnPerUsd]);

    const formatPrice = useCallback((ngnAmount, targetCurrency = currency) => {
        const val = convertFromNgn(ngnAmount, targetCurrency);
        if (targetCurrency === 'USD') {
            return `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        }
        return `₦${val.toLocaleString('en-NG')}`;
    }, [convertFromNgn, currency]);

    const value = useMemo(() => ({
        language,
        setLanguage,
        languages: LANGUAGES,
        timezone,
        setTimezone,
        commonTimezones: COMMON_TIMEZONES,
        currency,
        setCurrency,
        ngnPerUsd,
        setNgnPerUsd,
        t,
        formatInTimezone,
        convertWeeklySlot,
        convertFromNgn,
        formatPrice,
    }), [language, setLanguage, timezone, setTimezone, currency, setCurrency, ngnPerUsd, t, formatInTimezone, convertFromNgn, formatPrice]);

    return (
        <LocaleContext.Provider value={value}>
            <div id="google_translate_element" className="hidden" aria-hidden="true" />
            {children}
        </LocaleContext.Provider>
    );
};

export const useLocale = () => {
    const ctx = useContext(LocaleContext);
    if (!ctx) {
        throw new Error('useLocale must be used within a LocaleProvider');
    }
    return ctx;
};
