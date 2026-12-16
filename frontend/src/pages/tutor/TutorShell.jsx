import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Calendar, Inbox, Wallet, MessageSquare, BookOpen,
    FileText, Video, Settings, ShieldCheck,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { DashboardShell } from '../../components/layout';

const NAV_GROUPS = [
    {
        items: [
            { to: '/tutor/schedule', icon: Calendar, label: 'Schedule', end: true },
            { to: '/tutor/requests', icon: Inbox, label: 'Requests' },
            { to: '/tutor/wallet', icon: Wallet, label: 'Wallet' },
            { to: '/tutor/complaints', icon: MessageSquare, label: 'Feedback' },
            { to: '/tutor/materials', icon: BookOpen, label: 'Materials' },
            { to: '/tutor/exams', icon: FileText, label: 'Exams' },
            { to: '/tutor/media', icon: Video, label: 'Media' },
            { to: '/tutor/profile', icon: Settings, label: 'Settings' },
            { to: '/tutor/account', icon: ShieldCheck, label: 'Account' },
        ]
    }
];

export default function TutorShell() {
    const { token } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        if (!token) return;
        api.get(`/api/tutors/me/`, {
            headers: { Authorization: `Bearer ${token}` }
        }).then(res => {
            if (res.data.status !== 'APPROVED') navigate('/pending-approval', { replace: true });
        }).catch(() => {});
    }, [token, navigate]);

    return <DashboardShell navGroups={NAV_GROUPS} role="TUTOR" />;
}
