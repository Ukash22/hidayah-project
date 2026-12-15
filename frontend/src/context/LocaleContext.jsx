import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';

export const LANGUAGES = [
    { code: 'en', label: 'English', native: 'English', flag: '🇬🇧', dir: 'ltr' },
    { code: 'ar', label: 'Arabic', native: 'العربية', flag: '🇸🇦', dir: 'rtl' },
    { code: 'fr', label: 'French', native: 'Français', flag: '🇫🇷', dir: 'ltr' },
    { code: 'es', label: 'Spanish', native: 'Español', flag: '🇪🇸', dir: 'ltr' },
    { code: 'ur', label: 'Urdu', native: 'اردو', flag: '🇵🇰', dir: 'rtl' },
    { code: 'ha', label: 'Hausa', native: 'Hausa', flag: '🇳🇬', dir: 'ltr' },
];

export const COMMON_TIMEZONES = [
    { value: 'Africa/Lagos', label: 'West Africa Time (Lagos / WAT)', offset: 'UTC+1' },
    { value: 'Europe/London', label: 'United Kingdom (London / GMT/BST)', offset: 'UTC+0/+1' },
    { value: 'America/New_York', label: 'US Eastern (New York / EST/EDT)', offset: 'UTC-5/-4' },
    { value: 'America/Chicago', label: 'US Central (Chicago / CST/CDT)', offset: 'UTC-6/-5' },
    { value: 'America/Los_Angeles', label: 'US Pacific (Los Angeles / PST/PDT)', offset: 'UTC-8/-7' },
    { value: 'America/Toronto', label: 'Canada Eastern (Toronto)', offset: 'UTC-5/-4' },
    { value: 'Asia/Riyadh', label: 'Saudi Arabia (Riyadh / AST)', offset: 'UTC+3' },
    { value: 'Asia/Dubai', label: 'UAE (Dubai / GST)', offset: 'UTC+4' },
    { value: 'Asia/Karachi', label: 'Pakistan (Karachi / PKT)', offset: 'UTC+5' },
    { value: 'Asia/Kuala_Lumpur', label: 'Malaysia (Kuala Lumpur / MYT)', offset: 'UTC+8' },
    { value: 'Europe/Paris', label: 'Central Europe (Paris / CET)', offset: 'UTC+1/+2' },
    { value: 'Africa/Cairo', label: 'Egypt (Cairo / EET)', offset: 'UTC+2' },
    { value: 'Africa/Johannesburg', label: 'South Africa (Johannesburg / SAST)', offset: 'UTC+2' },
    { value: 'Australia/Sydney', label: 'Australia Eastern (Sydney / AEST)', offset: 'UTC+10/+11' },
    { value: 'UTC', label: 'Coordinated Universal Time (UTC)', offset: 'UTC+0' },
];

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

    const setLanguage = useCallback((code) => {
        const valid = LANGUAGES.some(l => l.code === code) ? code : 'en';
        setLanguageState(valid);
        try { localStorage.setItem('hidayah_language', valid); } catch {}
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

    // Format a date/ISO timestamp in the user's selected timezone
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

    // Convert a numeric NGN amount into the active currency ('NGN' or 'USD')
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
        convertFromNgn,
        formatPrice,
    }), [language, setLanguage, timezone, setTimezone, currency, setCurrency, ngnPerUsd, t, formatInTimezone, convertFromNgn, formatPrice]);

    return (
        <LocaleContext.Provider value={value}>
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
