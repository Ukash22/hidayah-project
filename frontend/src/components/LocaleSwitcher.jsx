import { useState, useRef, useEffect } from 'react';
import { Globe, Clock, ChevronDown } from 'lucide-react';
import { useLocale } from '../context/LocaleContext';

const LocaleSwitcher = ({ compact = false }) => {
    const {
        language, setLanguage, languages,
        timezone, setTimezone, commonTimezones,
        currency, setCurrency,
        t,
    } = useLocale();
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    const activeLang = languages.find(l => l.code === language) || languages[0];
    const hasCustomTz = !commonTimezones.some(tz => tz.value === timezone);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (ref.current && !ref.current.contains(e.target)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div className="relative" ref={ref}>
            <button
                type="button"
                onClick={() => setOpen(v => !v)}
                className={`flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 hover:bg-white text-slate-700 hover:text-primary transition-all shadow-sm ${
                    compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-1.5 text-[11px]'
                } font-bold`}
                title={`${t('language')} · ${t('timezone')} · ${t('currency')}`}
            >
                <Globe size={14} className="text-secondary shrink-0" />
                <span>{activeLang.flag} {activeLang.code.toUpperCase()}</span>
                <span className="text-slate-300">|</span>
                <span className="text-primary">{currency === 'USD' ? '$ USD' : '₦ NGN'}</span>
                <ChevronDown size={13} className={`text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
                <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 z-[300] space-y-4 text-left">
                    {/* International Language Selector */}
                    <div>
                        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-2">
                            <Globe size={12} className="text-secondary" />
                            <span>{t('language')}</span>
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                            {languages.map(lang => (
                                <button
                                    key={lang.code}
                                    type="button"
                                    onClick={() => setLanguage(lang.code)}
                                    className={`flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
                                        language === lang.code
                                            ? 'bg-primary text-white border-primary shadow-sm'
                                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-primary/40'
                                    }`}
                                >
                                    <span>{lang.flag}</span>
                                    <span className="truncate">{lang.native}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Currency Selector (USD for International / NGN for Nigeria) */}
                    <div>
                        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-2">
                            {t('currency')}
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                            <button
                                type="button"
                                onClick={() => setCurrency('NGN')}
                                className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                                    currency === 'NGN'
                                        ? 'bg-emerald-600 text-white border-emerald-600'
                                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-400'
                                }`}
                            >
                                🇳🇬 {t('nigeriaNaira')}
                            </button>
                            <button
                                type="button"
                                onClick={() => setCurrency('USD')}
                                className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                                    currency === 'USD'
                                        ? 'bg-indigo-600 text-white border-indigo-600'
                                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-indigo-400'
                                }`}
                            >
                                🌍 {t('internationalUsd')}
                            </button>
                        </div>
                    </div>

                    {/* Timezone Selector */}
                    <div>
                        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-1.5">
                            <Clock size={12} className="text-primary" />
                            <span>{t('timezone')}</span>
                        </label>
                        <select
                            value={timezone}
                            onChange={e => setTimezone(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 outline-none focus:border-primary"
                        >
                            {hasCustomTz && (
                                <option value={timezone}>{timezone} (Detected)</option>
                            )}
                            {commonTimezones.map(tz => (
                                <option key={tz.value} value={tz.value}>
                                    {tz.label} ({tz.offset})
                                </option>
                            ))}
                        </select>
                        <p className="text-[10px] text-slate-400 mt-1">
                            {t('localTimeLabel')}: <span className="font-bold text-slate-600">
                                {new Intl.DateTimeFormat('en-US', { timeZone: timezone, hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }).format(new Date())}
                            </span>
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
};

export default LocaleSwitcher;
