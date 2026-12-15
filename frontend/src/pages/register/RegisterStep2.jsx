import { Plus, Trash2 } from 'lucide-react';
import { useLocale } from '../../context/LocaleContext';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const LEVELS = [
    { value: 'PRIMARY', label: 'Primary School' },
    { value: 'SECONDARY', label: 'Secondary School' },
    { value: 'CAMBRIDGE_PRIMARY', label: 'Cambridge Primary' },
    { value: 'CAMBRIDGE_LOWER', label: 'Cambridge Lower Secondary' },
    { value: 'CAMBRIDGE_IGCSE', label: 'Cambridge IGCSE' },
    { value: 'CAMBRIDGE_ALEVEL', label: 'Cambridge AS & A Level' },
    { value: 'IB_DIPLOMA', label: 'IB Diploma / MYP' },
    { value: 'SAT_PREP', label: 'SAT / ACT Prep' },
    { value: 'IELTS_PREP', label: 'IELTS / TOEFL Prep' },
    { value: 'JUNIOR_WAEC', label: 'Junior WAEC' },
    { value: 'JAMB', label: 'JAMB' },
    { value: 'WAEC', label: 'WAEC' },
    { value: 'NECO', label: 'NECO' },
    { value: 'ADULT', label: 'Adult Learner' },
];
const EXAM_LEVELS = ['JAMB', 'WAEC', 'NECO', 'JUNIOR_WAEC', 'CAMBRIDGE_IGCSE', 'CAMBRIDGE_ALEVEL', 'IB_DIPLOMA', 'SAT_PREP', 'IELTS_PREP'];

const Field = ({ label, children }) => (
    <label className="flex flex-col gap-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 ml-1">{label}</span>
        {children}
    </label>
);

const inputCls = "w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3.5 text-slate-900 font-bold outline-none focus:border-primary/40 focus:bg-white transition-all";

export default function RegisterStep2({
    learning, setLearning,
    subjectsByCategory, subjectEnrollments, setSubjectEnrollments, toggleSubject,
    tutorsBySubject, loadingTutors,
    addScheduleSlot, removeScheduleSlot, updateScheduleSlot,
    pricingTiers = {}, preSelectedTutorName = '',
}) {
    const { formatPrice, timezone, convertWeeklySlot } = useLocale();
    const hourlyRate = pricingTiers[learning.classType];

    return (
        <>
            <h2 className="text-lg font-bold text-primary uppercase tracking-widest mb-6 flex items-center gap-2">
                <span className="w-7 h-7 bg-primary text-white rounded-lg flex items-center justify-center text-xs">2</span>
                Learning Plan
            </h2>

            {preSelectedTutorName && (
                <div className="mb-5 flex items-center gap-3 bg-primary/5 border border-primary/20 rounded-xl px-4 py-3">
                    <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                    <p className="text-sm font-semibold text-primary">
                        Preferred tutor pre-selected: <span className="font-bold">{preSelectedTutorName}</span>
                    </p>
                </div>
            )}

            <div className="grid grid-cols-2 gap-4 mb-6">
                <Field label="Class Type">
                    <select className={inputCls} value={learning.classType} onChange={e => setLearning(l => ({ ...l, classType: e.target.value }))}>
                        <option value="ONE_ON_ONE">One-on-One Class</option>
                        <option value="FAMILY_SHARED">Family Plan (Learn Together — Sibling Discount)</option>
                        <option value="FAMILY_BUNDLE">Family Plan (Separate 1-on-1s)</option>
                        <option value="GROUP">Group Class</option>
                    </select>
                </Field>
                {(learning.classType === 'FAMILY_SHARED' || learning.classType === 'FAMILY_BUNDLE') ? (
                    <Field label="Family Members (Siblings)">
                        <select className={inputCls} value={learning.familyMembersCount || 2} onChange={e => setLearning(l => ({ ...l, familyMembersCount: parseInt(e.target.value) }))}>
                            <option value="2">2 Siblings / Children</option>
                            <option value="3">3 Siblings / Children</option>
                            <option value="4">4 Siblings / Children</option>
                            <option value="5">5+ Siblings / Children</option>
                        </select>
                    </Field>
                ) : (
                    <Field label="Level">
                        <select className={inputCls} value={learning.level} onChange={e => setLearning(l => ({ ...l, level: e.target.value }))}>
                            {LEVELS.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
                        </select>
                    </Field>
                )}
                {(learning.classType === 'FAMILY_SHARED' || learning.classType === 'FAMILY_BUNDLE') && (
                    <Field label="Level">
                        <select className={inputCls} value={learning.level} onChange={e => setLearning(l => ({ ...l, level: e.target.value }))}>
                            {LEVELS.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
                        </select>
                    </Field>
                )}
                {EXAM_LEVELS.includes(learning.level) && (
                    <Field label="Target Exam Year">
                        <input type="number" className={inputCls} value={learning.targetExamYear} onChange={e => setLearning(l => ({ ...l, targetExamYear: e.target.value }))} min="2024" max="2035" />
                    </Field>
                )}
                <Field label="Hours per Session">
                    <select className={inputCls} value={learning.hoursPerSession} onChange={e => setLearning(l => ({ ...l, hoursPerSession: e.target.value }))}>
                        {['0.5', '1', '1.5', '2', '2.5', '3'].map(h => <option key={h} value={h}>{h} hr{h !== '1' ? 's' : ''}</option>)}
                    </select>
                </Field>
                <Field label="Preferred Start Date (optional)">
                    <input type="date" className={inputCls} value={learning.preferredStartDate} onChange={e => setLearning(l => ({ ...l, preferredStartDate: e.target.value }))} />
                </Field>
            </div>

            {/* Price preview */}
            {(() => {
                const baseRate = pricingTiers['ONE_ON_ONE'] || hourlyRate || 3000;
                const hrs = parseFloat(learning.hoursPerSession || '1');
                const count = parseInt(learning.familyMembersCount || 2);

                if (learning.classType === 'FAMILY_SHARED') {
                    const multiplier = 1.0 + (count >= 2 ? 0.35 : 0) + (count >= 3 ? 0.25 : 0) + (count >= 4 ? 0.20 * (count - 3) : 0);
                    const sessionCost = Math.round(baseRate * hrs * multiplier);
                    const undiscountedCost = Math.round(baseRate * hrs * count);
                    const savingsPercent = Math.round(((undiscountedCost - sessionCost) / undiscountedCost) * 100);

                    return (
                        <div className="mb-6 flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl px-5 py-3.5">
                            <div>
                                <div className="flex items-center gap-2">
                                    <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">
                                        Family Shared Rate ({count} Siblings)
                                    </p>
                                    <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                                        Save {savingsPercent}%
                                    </span>
                                </div>
                                <p className="text-xs font-semibold text-slate-500 mt-0.5">
                                    Base {formatPrice(baseRate)} × {hrs}h + sibling add-on per session
                                </p>
                            </div>
                            <div className="text-right">
                                <p className="text-xs text-slate-400 line-through">{formatPrice(undiscountedCost)}</p>
                                <p className="text-xl font-bold text-emerald-700">{formatPrice(sessionCost)}</p>
                                <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-600">Per session</p>
                            </div>
                        </div>
                    );
                }

                if (learning.classType === 'FAMILY_BUNDLE') {
                    const discountRate = count >= 4 ? 0.20 : count >= 3 ? 0.15 : 0.10;
                    const undiscountedCost = Math.round(baseRate * hrs * count);
                    const sessionCost = Math.round(undiscountedCost * (1 - discountRate));
                    const savingsPercent = Math.round(discountRate * 100);

                    return (
                        <div className="mb-6 flex items-center justify-between bg-blue-50 border border-blue-200 rounded-xl px-5 py-3.5">
                            <div>
                                <div className="flex items-center gap-2">
                                    <p className="text-[11px] font-bold uppercase tracking-wide text-blue-800">
                                        Family Multi-Student Bundle ({count} Children)
                                    </p>
                                    <span className="text-[9px] font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-full">
                                        Save {savingsPercent}%
                                    </span>
                                </div>
                                <p className="text-xs font-semibold text-slate-500 mt-0.5">
                                    {count} individual 1-on-1 sessions bundled
                                </p>
                            </div>
                            <div className="text-right">
                                <p className="text-xs text-slate-400 line-through">{formatPrice(undiscountedCost)}</p>
                                <p className="text-xl font-bold text-blue-700">{formatPrice(sessionCost)}</p>
                                <p className="text-[10px] font-semibold uppercase tracking-wide text-blue-600">Total per session slot</p>
                            </div>
                        </div>
                    );
                }

                if (hourlyRate) {
                    return (
                        <div className="mb-6 flex items-center justify-between bg-primary/5 border border-primary/15 rounded-xl px-5 py-3.5">
                            <div>
                                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                    {learning.classType === 'ONE_ON_ONE' ? 'One-on-One' : 'Group'} Rate
                                </p>
                                <p className="text-xs font-semibold text-slate-500 mt-0.5">
                                    {formatPrice(hourlyRate)} × {learning.hoursPerSession} hr
                                    {learning.hoursPerSession !== '1' ? 's' : ''} per session
                                </p>
                            </div>
                            <div className="text-right">
                                <p className="text-xl font-bold text-primary">
                                    {formatPrice(hourlyRate * parseFloat(learning.hoursPerSession))}
                                </p>
                                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Per session</p>
                            </div>
                        </div>
                    );
                }
                return null;
            })()}

            {/* Subjects */}
            <div className="mb-6">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-3">Select Subjects</p>
                {Object.keys(subjectsByCategory).length === 0 ? (
                    <div className="text-slate-500 text-sm font-bold">Loading subjects…</div>
                ) : (
                    Object.entries(subjectsByCategory).map(([cat, subjects]) => (
                        <div key={cat} className="mb-4">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-2">{cat}</p>
                            <div className="flex flex-wrap gap-2">
                                {subjects.map(sub => {
                                    const selected = sub in subjectEnrollments;
                                    return (
                                        <button key={sub} type="button" onClick={() => toggleSubject(sub)}
                                            className={`px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wide border transition-all ${selected ? 'bg-primary text-white border-primary' : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-primary/30'}`}>
                                            {sub}
                                        </button>
                                    );
                                })}
                            </div>
                            {subjects.filter(s => s in subjectEnrollments).map(sub => (
                                <div key={`t-${sub}`} className="mt-2 ml-1">
                                    <p className="text-[11px] font-semibold uppercase tracking-wide text-primary mb-1">{sub} — preferred tutor (optional)</p>
                                    {loadingTutors[sub] ? (
                                        <p className="text-xs text-slate-500 font-bold">Loading tutors…</p>
                                    ) : (tutorsBySubject[sub] || []).length === 0 ? (
                                        <p className="text-xs text-slate-500 font-bold">No tutors available — admin will assign one.</p>
                                    ) : (
                                        <select className={`${inputCls} text-sm py-2.5`} value={subjectEnrollments[sub] || ''} onChange={e => setSubjectEnrollments(prev => ({ ...prev, [sub]: e.target.value ? Number(e.target.value) : '' }))}>
                                            <option value="">No preference</option>
                                            {(tutorsBySubject[sub] || []).map(t => (
                                                <option key={t.id} value={t.id}>{t.user?.first_name} {t.user?.last_name}</option>
                                            ))}
                                        </select>
                                    )}
                                </div>
                            ))}
                        </div>
                    ))
                )}
            </div>

            {/* Schedule slots */}
            <div>
                <div className="flex items-center justify-between mb-3">
                    <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Preferred Schedule</p>
                        <p className="text-[10px] text-slate-400 font-semibold">Times shown in your timezone ({timezone})</p>
                    </div>
                    <button type="button" onClick={addScheduleSlot} className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-primary hover:text-primary-dark">
                        <Plus size={12} /> Add slot
                    </button>
                </div>
                <div className="space-y-2">
                    {learning.schedule.map((slot, i) => {
                        const watEquivalent = timezone !== 'Africa/Lagos' && slot.day && slot.time
                            ? convertWeeklySlot(slot.day, slot.time, timezone, 'Africa/Lagos')
                            : null;
                        return (
                            <div key={i} className="space-y-1">
                                <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                                    <select className={`${inputCls} flex-1 py-2.5 text-sm`} value={slot.day} onChange={e => updateScheduleSlot(i, 'day', e.target.value)}>
                                        {DAYS.map(d => <option key={d}>{d}</option>)}
                                    </select>
                                    <input type="time" className={`${inputCls} flex-1 py-2.5 text-sm`} value={slot.time} onChange={e => updateScheduleSlot(i, 'time', e.target.value)} />
                                    {learning.schedule.length > 1 && (
                                        <button type="button" onClick={() => removeScheduleSlot(i)} className="text-slate-300 hover:text-red-400 transition-colors self-end sm:self-center">
                                            <Trash2 size={16} />
                                        </button>
                                    )}
                                </div>
                                {watEquivalent && (
                                    <p className="text-[10px] font-semibold text-indigo-600 ml-1">
                                        🇳🇬 Nigeria (WAT) tutor view: {watEquivalent.label}
                                    </p>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </>
    );
}
