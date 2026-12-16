import {
    Home, Search, Video, BookOpen, FileText, GraduationCap,
    Bot, Target, TrendingUp, CreditCard, MessageSquare, Settings,
} from 'lucide-react';
import { DashboardShell } from '../../components/layout';

const NAV_GROUPS = [
    {
        items: [
            { to: '/student/overview', icon: Home, label: 'Overview', end: true },
            { to: '/student/find-tutor', icon: Search, label: 'Find Tutor' },
            { to: '/student/classes', icon: Video, label: 'Classes' },
            { to: '/student/library', icon: BookOpen, label: 'Library' },
            { to: '/student/exams', icon: FileText, label: 'Assessments' },
            { to: '/student/exam-practice', icon: GraduationCap, label: 'Exam Practice' },
            { to: '/student/ai-hub', icon: Bot, label: 'AI Hub' },
            { to: '/student/jamb', icon: Target, label: 'CBT Simulator' },
            { to: '/student/progress', icon: TrendingUp, label: 'Progress' },
            { to: '/student/finance', icon: CreditCard, label: 'Finance' },
            { to: '/student/feedback', icon: MessageSquare, label: 'Feedback' },
            { to: '/student/account', icon: Settings, label: 'Account' },
        ],
    },
];

export default function StudentShell() {
    return <DashboardShell navGroups={NAV_GROUPS} role="STUDENT" />;
}
