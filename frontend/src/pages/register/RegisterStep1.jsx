import { Eye, EyeOff, Globe, Clock } from 'lucide-react';
import {
    useLocale,
    INTERNATIONAL_COUNTRIES,
    COUNTRY_TO_TIMEZONE,
    getCurrencyForCountry,
} from '../../context/LocaleContext';

const Field = ({ label, children }) => (
    <label className="flex flex-col gap-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 ml-1">{label}</span>
        {children}
    </label>
);

const inputCls = "w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3.5 text-slate-900 font-bold outline-none focus:border-primary/40 focus:bg-white transition-all";

export default function RegisterStep1({ account, setAccount, showPass, setShowPass, showConfirmPass, setShowConfirmPass }) {
    const { timezone, setTimezone, commonTimezones, currency, setCurrency } = useLocale();
    const set = (key) => (e) => setAccount(a => ({ ...a, [key]: e.target.value }));

    const activeTz = account.timezone || timezone;
    const hasCustomTz = !commonTimezones.some(tz => tz.value === activeTz);

    const handleCountryChange = (e) => {
        const country = e.target.value;
        const mappedTz = COUNTRY_TO_TIMEZONE[country] || activeTz;
        const mappedCurrency = getCurrencyForCountry(country);
        setAccount(a => ({ ...a, country, timezone: mappedTz }));
        if (mappedTz) setTimezone(mappedTz);
        setCurrency(mappedCurrency);
    };

    const handleTimezoneChange = (e) => {
        const tz = e.target.value;
        setAccount(a => ({ ...a, timezone: tz }));
        setTimezone(tz);
    };

    return (
        <>
            <h2 className="text-lg font-bold text-primary uppercase tracking-widest mb-6 flex items-center gap-2">
                <span className="w-7 h-7 bg-primary text-white rounded-lg flex items-center justify-center text-xs">1</span>
                Your Account
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="First Name">
                    <input className={inputCls} value={account.firstName} onChange={set('firstName')} placeholder="e.g. Fatima" autoComplete="given-name" />
                </Field>
                <Field label="Last Name">
                    <input className={inputCls} value={account.lastName} onChange={set('lastName')} placeholder="e.g. Ibrahim" autoComplete="family-name" />
                </Field>
                <Field label="Username">
                    <input className={inputCls} value={account.username} onChange={e => setAccount(a => ({ ...a, username: e.target.value.toLowerCase() }))} placeholder="e.g. fatima_2025" autoComplete="username" />
                </Field>
                <Field label="Email">
                    <input type="email" className={inputCls} value={account.email} onChange={set('email')} placeholder="your@email.com" autoComplete="email" />
                </Field>
                <Field label="Password">
                    <div className="relative">
                        <input type={showPass ? 'text' : 'password'} className={inputCls} value={account.password} onChange={set('password')} placeholder="Min. 8 characters" autoComplete="new-password" />
                        <button type="button" onClick={() => setShowPass(v => !v)} aria-label={showPass ? 'Hide password' : 'Show password'} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-600">
                            {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                        </button>
                    </div>
                </Field>
                <Field label="Confirm Password">
                    <div className="relative">
                        <input type={showConfirmPass ? 'text' : 'password'} className={inputCls} value={account.confirmPassword} onChange={set('confirmPassword')} placeholder="Repeat password" autoComplete="new-password" />
                        <button type="button" onClick={() => setShowConfirmPass(v => !v)} aria-label={showConfirmPass ? 'Hide password' : 'Show password'} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-600">
                            {showConfirmPass ? <EyeOff size={17} /> : <Eye size={17} />}
                        </button>
                    </div>
                </Field>
                <Field label="Date of Birth">
                    <input type="date" className={inputCls} value={account.dob} onChange={set('dob')} autoComplete="bday" />
                </Field>
                <Field label="Gender">
                    <select className={inputCls} value={account.gender} onChange={set('gender')}>
                        <option>Male</option>
                        <option>Female</option>
                    </select>
                </Field>
                <Field label="Phone (optional)">
                    <input className={inputCls} value={account.phone} onChange={set('phone')} placeholder="+234... or +44..." autoComplete="tel" />
                </Field>
                <Field label="Country">
                    <div className="relative">
                        <Globe size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        <select className={`${inputCls} pl-10`} value={account.country} onChange={handleCountryChange} autoComplete="country-name">
                            <option value="">Select Country</option>
                            {INTERNATIONAL_COUNTRIES.map(c => (
                                <option key={c} value={c}>{c}</option>
                            ))}
                        </select>
                    </div>
                </Field>
                <Field label="Time Zone">
                    <div className="relative">
                        <Clock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        <select className={`${inputCls} pl-10`} value={activeTz} onChange={handleTimezoneChange}>
                            {hasCustomTz && <option value={activeTz}>{activeTz}</option>}
                            {commonTimezones.map(tz => (
                                <option key={tz.value} value={tz.value}>{tz.label} ({tz.offset})</option>
                            ))}
                        </select>
                    </div>
                </Field>
                <Field label="Payment Currency">
                    <div className="grid grid-cols-2 gap-2">
                        <button
                            type="button"
                            onClick={() => setCurrency('NGN')}
                            className={`py-3.5 px-3 rounded-2xl text-xs font-bold border transition-all ${
                                currency === 'NGN'
                                    ? 'bg-primary text-white border-primary shadow-sm'
                                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-primary/40'
                            }`}
                        >
                            Nigeria (₦ NGN)
                        </button>
                        <button
                            type="button"
                            onClick={() => setCurrency('USD')}
                            className={`py-3.5 px-3 rounded-2xl text-xs font-bold border transition-all ${
                                currency === 'USD'
                                    ? 'bg-secondary text-white border-secondary shadow-sm'
                                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-secondary/40'
                            }`}
                        >
                            International ($ USD)
                        </button>
                    </div>
                </Field>
            </div>
        </>
    );
}
