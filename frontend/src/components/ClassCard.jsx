import { useState, lazy, Suspense, memo } from 'react';
import { Link } from 'react-router-dom';
import { Calendar as IconCalendar, Clock as IconClock, User as IconUser, GraduationCap } from 'lucide-react';
import { useLocale } from '../context/LocaleContext';

const RescheduleModal = lazy(() => import('./RescheduleModal'));

const ClassCard = memo(function ClassCard({ cls, token, onJoin, onRefetch }) {
    const [showModal, setShowModal] = useState(false);
    const { formatInTimezone, timezone } = useLocale();

    return (
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-card-lg p-5 sm:p-6 md:p-8 flex flex-col lg:flex-row justify-between items-center gap-6 md:gap-8 hover:border-primary/30 transition-all shadow-sm">
            <div className="flex flex-col md:flex-row items-center gap-5 md:gap-8 text-center md:text-left w-full lg:w-auto">
                <div className="w-16 h-16 md:w-20 md:h-20 bg-primary/10 text-primary rounded-card flex items-center justify-center shadow-inner ring-1 ring-primary/15 shrink-0">
                    <GraduationCap size={30} />
                </div>
                <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-primary uppercase tracking-wide mb-1">{cls.type || 'REGULAR COURSE'}</p>
                    <h4 className="text-xl sm:text-2xl md:text-3xl font-display font-bold text-slate-900 dark:text-slate-100 mb-3 truncate">{cls.subject}</h4>
                    <div className="flex flex-wrap justify-center md:justify-start gap-3 font-semibold text-[11px] text-slate-600 dark:text-slate-300 uppercase bg-slate-50 dark:bg-slate-800/60 p-3 rounded-2xl w-fit mx-auto md:mx-0">
                        <span className="flex items-center gap-2"><IconCalendar size={12} className="text-primary" /> {formatInTimezone(cls.scheduled_at, timezone, { month: 'short', day: 'numeric', year: 'numeric', timeZoneName: undefined })}</span>
                        <span className="flex items-center gap-2"><IconClock size={12} className="text-indigo-600" /> {formatInTimezone(cls.scheduled_at, timezone, { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' })}</span>
                        <span className="flex items-center gap-2"><IconUser size={12} className="text-sky-600" /> Tutor: {cls.tutor_name}</span>
                    </div>
                </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-4 w-full lg:w-auto">
                <Link
                    to={`/student/classes/${cls.db_id || cls.id}`}
                    state={cls}
                    className="bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 px-8 py-5 rounded-3xl font-bold uppercase text-xs tracking-widest transition-all shadow-sm text-center"
                >
                    Details
                </Link>
                <button
                    onClick={() => setShowModal(true)}
                    className="bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 px-10 py-5 rounded-3xl font-bold uppercase text-xs tracking-widest transition-all shadow-sm"
                >
                    Reschedule
                </button>
                <button
                    onClick={() => onJoin(cls)}
                    className="bg-primary hover:bg-primary-dark text-white px-12 py-5 rounded-3xl font-bold uppercase text-xs tracking-[0.2em] shadow-2xl shadow-primary/20 active:scale-95 transition-all"
                >
                    Join Live Class →
                </button>
            </div>

            <Suspense fallback={null}>
                <RescheduleModal
                    isOpen={showModal}
                    onClose={() => setShowModal(false)}
                    sessionId={cls.db_id}
                    sessionType={cls.type || 'REGULAR'}
                    initiatedBy="STUDENT"
                    token={token}
                    onSuccess={onRefetch}
                />
            </Suspense>
        </div>
    );
});

export default ClassCard;
