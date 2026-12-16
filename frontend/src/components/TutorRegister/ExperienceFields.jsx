import React, { useState } from 'react';
import { Briefcase, Languages, DollarSign, FileText, GraduationCap } from 'lucide-react';
import DefaultFileUploadBox from './FileUploadBox';
import { useLocale } from '../../context/LocaleContext';

const ExperienceFields = ({ formData, handleChange, handleFileChange, files, FileUploadBox = DefaultFileUploadBox }) => {
    const { ngnPerUsd, formatPrice, currency } = useLocale();
    const [rateCurrency, setRateCurrency] = useState(
        formData.country && formData.country.toLowerCase() !== 'nigeria' ? 'USD' : currency
    );

    const displayRate = rateCurrency === 'USD'
        ? Number(((parseFloat(formData.hourlyRate) || 0) / ngnPerUsd).toFixed(2))
        : formData.hourlyRate;

    const onRateChange = (e) => {
        const raw = parseFloat(e.target.value) || 0;
        const ngnVal = rateCurrency === 'USD' ? Math.round(raw * ngnPerUsd) : raw;
        handleChange({ target: { name: 'hourlyRate', value: String(ngnVal) } });
    };

    return (
        <div className="space-y-8">
            <div className="grid md:grid-cols-3 gap-6">
                <div className="space-y-2">
                    <label htmlFor="tutor-experienceYears" className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 ml-1">Experience (Years) *</label>
                    <div className="relative">
                        <Briefcase className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input id="tutor-experienceYears" type="number" name="experienceYears" required value={formData.experienceYears} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 pl-12 text-slate-900 font-bold outline-none focus:border-primary/40 focus:bg-white transition-all font-display" />
                    </div>
                </div>
                <div className="space-y-2">
                    <label htmlFor="tutor-languages" className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 ml-1">Languages Spoken *</label>
                    <div className="relative">
                        <Languages className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input id="tutor-languages" type="text" name="languages" required placeholder="English, Arabic..." value={formData.languages} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 pl-12 text-slate-900 font-bold outline-none focus:border-primary/40 focus:bg-white transition-all font-display" />
                    </div>
                </div>
                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <label htmlFor="tutor-hourlyRate" className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 ml-1">
                            Desired Hourly Rate ({rateCurrency === 'USD' ? '$' : '₦'}) *
                        </label>
                        <div className="flex rounded-lg border border-slate-200 overflow-hidden text-[10px] font-bold">
                            <button
                                type="button"
                                onClick={() => setRateCurrency('NGN')}
                                className={`px-2 py-0.5 ${rateCurrency === 'NGN' ? 'bg-primary text-white' : 'bg-slate-100 text-slate-600'}`}
                            >
                                ₦ NGN
                            </button>
                            <button
                                type="button"
                                onClick={() => setRateCurrency('USD')}
                                className={`px-2 py-0.5 ${rateCurrency === 'USD' ? 'bg-secondary text-white' : 'bg-slate-100 text-slate-600'}`}
                            >
                                $ USD
                            </button>
                        </div>
                    </div>
                    <div className="relative">
                        <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input id="tutor-hourlyRate" type="number" step={rateCurrency === 'USD' ? '0.5' : '100'} name="hourlyRate" required value={displayRate} onChange={onRateChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 pl-12 text-slate-900 font-bold outline-none focus:border-primary/40 focus:bg-white transition-all font-display" />
                    </div>
                    <p className="text-[11px] font-semibold text-slate-500 ml-1">
                        Nigeria: {formatPrice(formData.hourlyRate, 'NGN')}/hr · International: {formatPrice(formData.hourlyRate, 'USD')}/hr
                    </p>
                </div>
            </div>
            
            <div className="grid md:grid-cols-2 gap-6 p-6 rounded-card bg-slate-50 border border-slate-200">
                <FileUploadBox
                    name="cv"
                    accept=".pdf,.doc,.docx"
                    onChange={handleFileChange}
                    file={files.cv}
                    icon={FileText}
                    required
                    label="CV / Resume (PDF or Doc)"
                />
                <FileUploadBox
                    name="credentials"
                    accept="image/*,.pdf"
                    onChange={handleFileChange}
                    file={files.credentials}
                    icon={GraduationCap}
                    label="Certificates / Credentials"
                />
            </div>
        </div>
    );
};

export default ExperienceFields;
