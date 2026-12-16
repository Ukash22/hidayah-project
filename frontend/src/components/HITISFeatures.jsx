import React from 'react';
import { motion } from 'framer-motion';
import { ClipboardCheck, Sparkles } from 'lucide-react';

const HITISFeatures = () => {
    const features = [
        {
            title: "CBT Practice Center",
            description: "Prepare for Cambridge IGCSE, JAMB, WAEC & NECO with our state-of-the-art Computer Based Test simulation.",
            icon: ClipboardCheck,
            link: "/exam-practice",
            color: "from-primary to-indigo-700",
            badge: "Exam Prep"
        },
        {
            title: "AI Question Hub",
            description: "Generate personalized practice questions based on your specific curriculum, exam, and year.",
            icon: Sparkles,
            link: "/ai-hub",
            color: "from-indigo-600 to-blue-800",
            badge: "Smart AI"
        }
    ];

    return (
        <section id="features" className="py-24 bg-white overflow-hidden">
            <div className="container">
                <div className="text-center mb-16">
                    <span className="text-secondary font-semibold uppercase tracking-wide text-[11px] mb-4 block">New HITIS Modules</span>
                    <h2 className="text-4xl md:text-5xl font-display text-primary font-bold mb-6 tracking-tighter">Global Academic Tools</h2>
                    <p className="text-slate-500 max-w-2xl mx-auto text-lg leading-relaxed">
                        We've integrated modern technology to help you excel in <span className="font-bold text-primary italic">Western Academic Subjects</span> and <span className="font-bold text-secondary italic">Timeless Islamic Sciences</span>.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
                    {features.map((feature, idx) => {
                        const FeatureIcon = feature.icon;
                        return (
                            <motion.div
                                key={idx}
                                whileHover={{ y: -10 }}
                                className={`relative overflow-hidden group bg-gradient-to-br ${feature.color} p-7 sm:p-10 rounded-card-lg shadow-2xl hover:shadow-primary/30 transition-all cursor-pointer`}
                                onClick={() => window.location.href = feature.link}
                            >
                                <div className="relative z-10">
                                    <span className="inline-block px-4 py-1 bg-white/20 backdrop-blur-md rounded-full text-[11px] font-semibold uppercase tracking-wide text-white mb-6">
                                        {feature.badge}
                                    </span>
                                    <h3 className="text-2xl sm:text-3xl font-display text-white font-bold mb-4">{feature.title}</h3>
                                    <p className="text-white/85 text-base sm:text-lg font-medium mb-8 leading-relaxed">
                                        {feature.description}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-4">
                                        <span className="bg-white text-primary px-6 sm:px-8 py-3 rounded-xl font-bold text-xs uppercase tracking-widest transition-all group-hover:bg-secondary group-hover:text-white">
                                            Explore Now
                                        </span>
                                        <span className="text-white/75 text-sm font-bold uppercase tracking-tighter group-hover:translate-x-2 transition-transform">
                                            Get Started →
                                        </span>
                                    </div>
                                </div>
                                <div className="absolute -right-6 -bottom-6 opacity-10 group-hover:rotate-12 group-hover:scale-110 transition-all select-none text-white">
                                    <FeatureIcon size={180} strokeWidth={1.25} />
                                </div>

                                {/* Decorative Elements */}
                                <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16 blur-2xl"></div>
                                <div className="absolute bottom-0 left-0 w-32 h-32 bg-black/5 rounded-full -ml-16 -mb-16 blur-2xl"></div>
                            </motion.div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
};

export default HITISFeatures;
