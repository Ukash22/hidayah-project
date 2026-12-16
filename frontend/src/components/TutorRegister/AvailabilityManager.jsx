import React from 'react';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useLocale } from '../../context/LocaleContext';

const AvailabilityManager = ({ formData, addAvailabilitySlot, removeAvailabilitySlot, updateAvailabilitySlot, totalWeeklyHours, totalMonthlyHours, monthlyEarnings }) => {
    const { formatPrice, timezone } = useLocale();
    const activeTz = formData.timezone || timezone;
    const formatTime12h = (t) => {
        if (!t) return '';
        let [h, m] = t.split(':');
        h = parseInt(h);
        const ampm = h >= 12 ? 'PM' : 'AM';
        h = h % 12 || 12;
        return `${h}:${m || '00'} ${ampm}`;
    };

    return (
        <div className="space-y-8 bg-white p-6 sm:p-8 rounded-card-lg border border-slate-200 relative overflow-hidden shadow-lg">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 relative z-10">
                <div>
                    <h4 className="text-lg font-bold uppercase tracking-tight text-primary flex items-center gap-2 font-display">
                        <span className="w-1.5 h-6 bg-primary rounded-full"></span>
                        Instructor Availability
                    </h4>
                    <p className="text-[11px] text-slate-500 font-semibold uppercase tracking-wide mt-1">Set your standard weekly operating hours ({activeTz})</p>
                </div>
                <button 
                    type="button"
                    onClick={addAvailabilitySlot}
                    className="bg-primary hover:bg-primary-dark text-white w-11 h-11 rounded-2xl flex items-center justify-center shadow-lg shadow-primary/20 transition-all active:scale-95 group"
                    title="Add Day"
                >
                    <div className="text-2xl font-light group-hover:rotate-90 transition-transform">+</div>
                </button>
            </div>
            
            <div className="space-y-4 relative z-10">
                {formData.availabilitySlots.map((slot, index) => (
                    <motion.div 
                        key={index} 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 p-5 sm:p-6 rounded-3xl bg-slate-50 border border-slate-200 group hover:border-primary/40 transition-all relative"
                    >
                        <div className="space-y-2">
                            <label htmlFor={`slot-${index}-day`} className="text-[11px] font-semibold uppercase tracking-wide text-primary ml-1">Day</label>
                            <select
                                id={`slot-${index}-day`}
                                className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3.5 text-xs font-bold text-slate-900 uppercase outline-none focus:border-primary transition-all cursor-pointer"
                                value={slot.day}
                                onChange={(e) => updateAvailabilitySlot(index, 'day', e.target.value)}
                            >
                                <option value="">Select Day</option>
                                {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(d => (
                                    <option key={d} value={d}>{d}</option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-2">
                            <div className="flex justify-between items-center px-1">
                                <label htmlFor={`slot-${index}-start`} className="text-[11px] font-semibold uppercase tracking-wide text-primary">From</label>
                                <span className="text-[11px] font-semibold text-slate-500 uppercase">{formatTime12h(slot.startTime)}</span>
                            </div>
                            <input
                                id={`slot-${index}-start`}
                                type="time"
                                className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3.5 text-xs font-bold text-slate-900 outline-none focus:border-primary transition-all"
                                value={slot.startTime}
                                onChange={(e) => updateAvailabilitySlot(index, 'startTime', e.target.value)}
                            />
                        </div>
                        <div className="space-y-2 relative">
                            <div className="flex justify-between items-center px-1">
                                <label htmlFor={`slot-${index}-end`} className="text-[11px] font-semibold uppercase tracking-wide text-primary">To</label>
                                <span className="text-[11px] font-semibold text-slate-500 uppercase">{formatTime12h(slot.endTime)}</span>
                            </div>
                            <div className="flex gap-3">
                                <input
                                    id={`slot-${index}-end`}
                                    type="time"
                                    className="flex-1 bg-white border border-slate-200 rounded-xl px-4 py-3.5 text-xs font-bold text-slate-900 outline-none focus:border-primary transition-all"
                                    value={slot.endTime}
                                    onChange={(e) => updateAvailabilitySlot(index, 'endTime', e.target.value)}
                                />
                                {formData.availabilitySlots.length > 1 && (
                                    <button 
                                        type="button"
                                        onClick={() => removeAvailabilitySlot(index)}
                                        className="bg-red-50 text-red-600 w-12 h-12 rounded-xl border border-red-200 hover:bg-red-100 transition-all flex items-center justify-center shrink-0"
                                    >
                                        <X size={16} />
                                    </button>
                                )}
                            </div>
                        </div>
                    </motion.div>
                ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 relative z-10 pt-4 border-t border-slate-100">
                <div className="bg-slate-50 p-6 rounded-3xl border border-slate-200 flex flex-col items-center text-center">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-2">Weekly Commitment</span>
                    <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-bold text-slate-900 font-display">{totalWeeklyHours.toFixed(1)}</span>
                        <span className="text-sm font-bold text-slate-500 uppercase">Hrs/Wk</span>
                    </div>
                </div>
                <div className="bg-slate-50 p-6 rounded-3xl border border-slate-200 flex flex-col items-center text-center">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-2">Monthly Effort</span>
                    <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-bold text-slate-900 font-display">{totalMonthlyHours.toFixed(1)}</span>
                        <span className="text-sm font-bold text-slate-500 uppercase">Hrs/Mo</span>
                    </div>
                </div>
                <div className="bg-primary/5 p-6 rounded-3xl border border-primary/20 flex flex-col items-center text-center">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-primary mb-2">Est. Earnings</span>
                    <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-bold text-primary font-display">{formatPrice(monthlyEarnings)}</span>
                        <span className="text-xs font-bold text-primary uppercase ml-1">/ Month</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AvailabilityManager;
