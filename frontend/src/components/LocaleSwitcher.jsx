import { useState, useRef, useEffect } from 'react';
import { Globe, ChevronDown } from 'lucide-react';
import { useLocale } from '../context/LocaleContext';

const LocaleSwitcher = ({ compact = false }) => {
    const { language, setLanguage, languages, t } = useLocale();
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    const activeLang = languages.find(l => l.code === language) || languages[0];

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
        <div className="relative notranslate" ref={ref}>
            <button
                type="button"
                onClick={() => setOpen(v => !v)}
                className={`flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/95 hover:bg-white text-slate-700 hover:text-primary transition-all shadow-sm font-bold ${
                    compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-1.5 text-[11px]'
                }`}
                aria-label={t('language')}
                title={t('language')}
            >
                <Globe size={14} className="text-secondary shrink-0" />
                <span>{activeLang.flag}</span>
                <span className="hidden sm:inline">{activeLang.native}</span>
                <span className="sm:hidden">{activeLang.code.toUpperCase()}</span>
                <ChevronDown size={13} className={`text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
                <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl shadow-2xl border border-slate-200 p-2.5 z-[300] text-left">
                    <div className="px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 border-b border-slate-100 mb-1.5">
                        <Globe size={12} className="text-secondary" />
                        <span>{t('language')}</span>
                    </div>
                    <div className="grid grid-cols-1 gap-1 max-h-72 overflow-y-auto">
                        {languages.map(lang => (
                            <button
                                key={lang.code}
                                type="button"
                                onClick={() => {
                                    setLanguage(lang.code);
                                    setOpen(false);
                                }}
                                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                                    language === lang.code
                                        ? 'bg-primary text-white shadow-sm'
                                        : 'text-slate-700 hover:bg-slate-50'
                                }`}
                            >
                                <span className="flex items-center gap-2">
                                    <span>{lang.flag}</span>
                                    <span>{lang.native}</span>
                                </span>
                                <span className={`text-[10px] uppercase ${language === lang.code ? 'text-white/80' : 'text-slate-400'}`}>
                                    {lang.code}
                                </span>
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default LocaleSwitcher;
