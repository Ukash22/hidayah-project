import React from 'react';
import { Globe, Phone, MapPin, Image as ImageIcon, Clock } from 'lucide-react';
import { COUNTRIES } from '../../constants/registration';
import DefaultFileUploadBox from './FileUploadBox';
import { useLocale, COUNTRY_TO_TIMEZONE, getCurrencyForCountry } from '../../context/LocaleContext';

const ProfileFields = ({ formData, handleChange, handleFileChange, files, FileUploadBox = DefaultFileUploadBox }) => {
    const { commonTimezones, timezone, setTimezone, setCurrency } = useLocale();
    const activeTz = formData.timezone || timezone;
    const hasCustomTz = !commonTimezones.some(tz => tz.value === activeTz);

    const onCountryChange = (e) => {
        handleChange(e);
        const country = e.target.value;
        const mappedTz = COUNTRY_TO_TIMEZONE[country];
        if (mappedTz) {
            handleChange({ target: { name: 'timezone', value: mappedTz } });
            setTimezone(mappedTz);
        }
        if (country) {
            setCurrency(getCurrencyForCountry(country));
        }
    };

    const onTimezoneChange = (e) => {
        handleChange(e);
        setTimezone(e.target.value);
    };

    return (
        <div className="space-y-6">
            <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                    <label htmlFor="tutor-firstName" className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 ml-1">First Name *</label>
                    <input id="tutor-firstName" type="text" name="firstName" value={formData.firstName} onChange={handleChange} required placeholder="Umar" autoComplete="given-name" className="w-full bg-black/40 border border-white/15 rounded-2xl p-4 text-white font-bold outline-none focus:border-blue-500/30 transition-all font-display" />
                </div>
                <div className="space-y-2">
                    <label htmlFor="tutor-lastName" className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 ml-1">Last Name *</label>
                    <input id="tutor-lastName" type="text" name="lastName" value={formData.lastName} onChange={handleChange} required placeholder="Muhammad" autoComplete="family-name" className="w-full bg-black/40 border border-white/15 rounded-2xl p-4 text-white font-bold outline-none focus:border-blue-500/30 transition-all font-display" />
                </div>
            </div>
            <div className="grid md:grid-cols-3 gap-4">
                <div className="space-y-2">
                    <label htmlFor="tutor-age" className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 ml-1">Age *</label>
                    <input id="tutor-age" type="number" name="age" value={formData.age} onChange={handleChange} required placeholder="e.g. 28" className="w-full bg-black/40 border border-white/15 rounded-2xl p-4 text-white font-bold outline-none focus:border-blue-500/30 transition-all font-display" />
                </div>
                <div className="space-y-2">
                    <label htmlFor="tutor-gender" className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 ml-1">Gender *</label>
                    <select id="tutor-gender" name="gender" value={formData.gender} onChange={handleChange} autoComplete="sex" className="w-full bg-black/40 border border-white/15 rounded-2xl p-4 text-white font-bold outline-none focus:border-blue-500/30 transition-all appearance-none cursor-pointer font-display">
                        <option className="bg-[#0a0c10]">Male</option>
                        <option className="bg-[#0a0c10]">Female</option>
                    </select>
                </div>
                <div className="space-y-2">
                    <label htmlFor="tutor-phone" className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 ml-1">Phone *</label>
                    <div className="relative">
                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600" size={14} />
                        <input id="tutor-phone" type="text" name="phone" value={formData.phone} onChange={handleChange} required placeholder="+234..." autoComplete="tel" className="w-full bg-black/40 border border-white/15 rounded-2xl p-4 pl-9 text-white font-bold outline-none focus:border-blue-500/30 transition-all font-display" />
                    </div>
                </div>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                    <label htmlFor="tutor-country" className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 ml-1">Country *</label>
                    <div className="relative">
                        <Globe className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600" size={18} />
                        <select id="tutor-country" name="country" required value={formData.country} onChange={onCountryChange} autoComplete="country-name" className="w-full bg-black/40 border border-white/15 rounded-2xl p-4 pl-12 text-white font-bold outline-none focus:border-blue-500/30 transition-all appearance-none cursor-pointer font-display">
                            <option value="" className="bg-[#0a0c10]">Select Country</option>
                            {COUNTRIES.map(group => (
                                <optgroup key={group.label} label={group.label} className="bg-[#0a0c10]">
                                    {group.options.map(country => (
                                        <option key={country} value={country} className="bg-[#0a0c10]">{country}</option>
                                    ))}
                                </optgroup>
                            ))}
                            <option value="Other" className="bg-[#0a0c10]">Other</option>
                        </select>
                    </div>
                </div>
                <FileUploadBox
                    name="image"
                    accept="image/*"
                    onChange={handleFileChange}
                    file={files.image}
                    icon={ImageIcon}
                    required
                    label="Profile Photo"
                />
            </div>
            <div className="space-y-2">
                <label htmlFor="tutor-timezone" className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 ml-1">Time Zone *</label>
                <div className="relative">
                    <Clock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600" size={18} />
                    <select id="tutor-timezone" name="timezone" required value={activeTz} onChange={onTimezoneChange} className="w-full bg-black/40 border border-white/15 rounded-2xl p-4 pl-12 text-white font-bold outline-none focus:border-blue-500/30 transition-all appearance-none cursor-pointer font-display">
                        {hasCustomTz && <option value={activeTz} className="bg-[#0a0c10]">{activeTz}</option>}
                        {commonTimezones.map(tz => (
                            <option key={tz.value} value={tz.value} className="bg-[#0a0c10]">
                                {tz.label} ({tz.offset})
                            </option>
                        ))}
                    </select>
                </div>
            </div>
            <div className="space-y-2">
                <label htmlFor="tutor-address" className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 ml-1">Full Address *</label>
                <div className="relative">
                    <MapPin className="absolute left-4 top-4 text-slate-600" size={18} />
                    <textarea id="tutor-address" name="address" value={formData.address} onChange={handleChange} required placeholder="Street Name, House Number, City, State" autoComplete="street-address" className="w-full bg-black/40 border border-white/15 rounded-2xl p-4 pl-12 text-white font-bold outline-none focus:border-blue-500/30 transition-all min-h-[80px] resize-none font-display" />
                </div>
            </div>
        </div>
    );
};

export default ProfileFields;
