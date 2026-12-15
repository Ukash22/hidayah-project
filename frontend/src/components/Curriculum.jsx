import React from 'react';
import { motion } from 'framer-motion';
import { useLocale } from '../context/LocaleContext';

const Curriculum = () => {
    const { t } = useLocale();
    const courses = [
        { title: "Cambridge International", levels: "Primary · Lower Sec · IGCSE · AS & A Level", description: "Full Cambridge Assessment International Education (CAIE) pathway for Mathematics, Sciences, English & Computing." },
        { title: "International Exam Prep", levels: "IGCSE · IB · SAT · IELTS · TOEFL · GCSE", description: "Targeted exam coaching, past-paper mastery, and CBT simulations for top global university admissions." },
        { title: "Quranic Recitation & Hifz", levels: "Beginner to Hafiz", description: "Master Tajweed rules and structured memorization with certified 1-on-1 Huffaz tutors." },
        { title: "Arabic Foundation", levels: "Levels 1-4", description: "Comprehensive reading, writing, grammar (Nahw & Sarf), and conversational Arabic." },
        { title: "Islamic Studies", levels: "All Ages", description: "Aqeedah, Fiqh, Hadith, Seerah, and Islamic History integrated for global Muslim families." },
        { title: "National & West African", levels: "WAEC · JAMB · NECO · BECE", description: "Focused academic coaching and CBT practice for Nigerian and regional board examinations." }
    ];

    return (
        <section id="curriculum" className="bg-white">
            <div className="container">
                <div className="flex flex-col md:flex-row gap-12 items-center">
                    <div className="md:w-1/3">
                        <h2 className="text-4xl text-primary mb-6 leading-tight">{t('curriculumHeading')} <span className="text-secondary">{t('curriculumAccent')}</span> {t('curriculumEnd')}</h2>
                        <p className="text-text-light mb-8">{t('curriculumDesc')}</p>
                        <div className="space-y-4">
                            {["International Certification", "Personalized Pace", "Modern Digital Tools"].map(check => (
                                <div key={check} className="flex items-center gap-3">
                                    <div className="w-6 h-6 rounded-full bg-green-100 text-green-600 flex items-center justify-center text-xs">✓</div>
                                    <span className="font-semibold text-primary">{check}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="md:w-2/3 grid grid-cols-1 sm:grid-cols-2 gap-6">
                        {courses.map((course, index) => (
                            <motion.div
                                key={index}
                                whileHover={{ scale: 1.02 }}
                                className="p-8 rounded-3xl bg-surface border border-slate-100 hover:border-primary/20 transition-all"
                            >
                                <h3 className="text-xl text-primary mb-2">{course.title}</h3>
                                <span className="inline-block px-3 py-1 rounded-full bg-primary/5 text-primary text-xs font-bold mb-4">{course.levels}</span>
                                <p className="text-text-light text-sm">{course.description}</p>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
};

export default Curriculum;
