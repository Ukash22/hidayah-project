 
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowRight, MonitorCheck, Globe, Video, Award, BookOpen, CheckCircle2 } from 'lucide-react';
import { useLocale } from '../context/LocaleContext';

const Hero = () => {
    const { t } = useLocale();
    return (
        <section className="relative min-h-screen flex items-center pt-20 overflow-hidden bg-surface">
            {/* Static gradient wash — decoration shouldn't animate (UI-4) */}
            <div className="absolute inset-0 -z-10 bg-[radial-gradient(60%_80%_at_80%_20%,rgba(30,64,175,0.07),transparent),radial-gradient(50%_60%_at_10%_90%,rgba(14,165,233,0.06),transparent)]"></div>

            <div className="container grid md:grid-cols-2 gap-12 items-center">
                <motion.div
                    initial={{ opacity: 0, x: -50 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.8 }}
                >
                    <span className="inline-block py-1 px-4 rounded-full bg-secondary/10 text-secondary font-semibold text-sm mb-6 uppercase tracking-wider">
                        {t('heroBadge')}
                    </span>
                    <h1 className="text-5xl md:text-7xl mb-6 text-primary">
                        {t('heroTitlePrefix')} <span className="text-secondary">{t('heroTitleAccent')}</span>
                    </h1>
                    <p className="text-lg text-text-light mb-8 max-w-lg font-medium">
                        {t('heroSubtitle')}
                    </p>
                    <div className="flex flex-col sm:flex-row gap-4 mb-12">
                        <Link to="/#trial-form" className="btn btn-primary px-8 py-4 shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2">
                            <span>{t('heroCtaTrial')}</span>
                            <ArrowRight size={18} />
                        </Link>
                        <Link to="/exam-practice" className="btn bg-white border border-slate-200 text-primary px-8 py-4 hover:bg-slate-50 flex items-center justify-center gap-2">
                            <MonitorCheck size={18} className="text-secondary" />
                            <span>{t('heroCtaCbt')}</span>
                            <span className="px-2 py-0.5 bg-secondary/10 text-secondary text-[11px] font-semibold rounded-full uppercase tracking-wide">{t('heroNew')}</span>
                        </Link>
                    </div>

                    {/* Highlights Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-slate-100 pt-8">
                        <div>
                            <p className="font-bold text-primary text-lg text-nowrap">Certified</p>
                            <p className="text-text-light text-xs">Expert Tutors</p>
                        </div>
                        <div>
                            <p className="font-bold text-primary text-lg text-nowrap">Global</p>
                            <p className="text-text-light text-xs">International</p>
                        </div>
                        <div>
                            <p className="font-bold text-primary text-lg text-nowrap">AI Hub</p>
                            <p className="text-secondary text-xs font-bold">Powered Learning</p>
                        </div>
                        <div>
                            <p className="font-bold text-primary text-lg text-nowrap">CBT</p>
                            <p className="text-secondary text-xs font-bold">Exam Prep</p>
                        </div>
                    </div>
                </motion.div>

                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.8, delay: 0.15 }}
                    className="relative"
                >
                    <div className="relative z-10 rounded-card-lg bg-white border border-slate-200 shadow-2xl p-6 sm:p-8 space-y-6">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                            <div className="flex items-center gap-3">
                                <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                                    <Globe size={22} />
                                </div>
                                <div>
                                    <p className="text-xs font-bold uppercase tracking-wider text-secondary">Global Classroom</p>
                                    <h3 className="text-lg font-bold text-primary">Cambridge, CBT &amp; Islamic Studies</h3>
                                </div>
                            </div>
                            <span className="px-3 py-1 rounded-full bg-secondary/10 text-secondary text-xs font-bold">Live</span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {[
                                { icon: Video, title: '1-on-1 Live HD', desc: 'Interactive whiteboard & video' },
                                { icon: BookOpen, title: 'Cambridge & WAEC', desc: 'IGCSE, A-Level, IB, SAT, JAMB' },
                                { icon: Award, title: 'Verified Tutors', desc: 'Vetted subject specialists' },
                                { icon: CheckCircle2, title: 'Any Time Zone', desc: 'Auto-synced local class times' },
                            ].map((item) => (
                                <div key={item.title} className="p-4 rounded-2xl bg-surface border border-slate-100 flex items-start gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                        <item.icon size={18} />
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-primary">{item.title}</p>
                                        <p className="text-xs text-text-light mt-0.5">{item.desc}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </motion.div>
            </div>
        </section>
    );
};

export default Hero;
