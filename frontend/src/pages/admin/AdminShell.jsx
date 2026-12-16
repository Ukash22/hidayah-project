import {
    Globe, Inbox, Users, UserCheck, ClipboardList, Calendar,
    GraduationCap, BookOpen, FileText, Wallet, Send, Landmark,
    AlertTriangle, Settings, ShieldCheck,
} from 'lucide-react';
import { DashboardShell } from '../../components/layout';

const NAV_GROUPS = [
    {
        items: [
            { to: '/admin/overview', icon: Globe, label: 'Overview', end: true },
            { to: '/admin/admissions', icon: Inbox, label: 'Admissions' },
            { to: '/admin/students', icon: Users, label: 'Students' },
            { to: '/admin/tutors', icon: UserCheck, label: 'Tutors' },
            { to: '/admin/recruitment', icon: ClipboardList, label: 'Recruitment' },
            { to: '/admin/bookings', icon: Calendar, label: 'Bookings' },
            { to: '/admin/classes', icon: GraduationCap, label: 'Classes' },
            { to: '/admin/curriculum', icon: BookOpen, label: 'Curriculum' },
            { to: '/admin/exams', icon: FileText, label: 'Exams' },
            { to: '/admin/financials', icon: Wallet, label: 'Financials' },
            { to: '/admin/payouts', icon: Send, label: 'Payouts' },
            { to: '/admin/withdrawals', icon: Landmark, label: 'Withdrawals' },
            { to: '/admin/complaints', icon: AlertTriangle, label: 'Complaints' },
            { to: '/admin/settings', icon: Settings, label: 'Settings' },
            { to: '/admin/account', icon: ShieldCheck, label: 'Account' },
        ]
    }
];

export default function AdminShell() {
    return <DashboardShell navGroups={NAV_GROUPS} role="ADMIN" />;
}
