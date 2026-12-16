import { Link } from 'react-router-dom';
import { Sun, Moon, Home, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import NotificationCenter from '../NotificationCenter';
import LocaleSwitcher from '../LocaleSwitcher';
import SidebarGroup from './SidebarGroup';

const PORTAL_LABEL = {
    ADMIN: 'Admin Portal',
    TUTOR: 'Tutor Portal',
    STUDENT: 'Student Portal',
    PARENT: 'Parent Portal',
};

export default function Sidebar({ navGroups, role, isDark, onToggleTheme, onLogout, onCloseSidebar }) {
    const { user } = useAuth();

    return (
        <div className="h-full flex flex-col">
            {/* Brand */}
            <div className="p-6 border-b border-white/5">
                <Link to="/" className="flex items-center gap-3 group" onClick={onCloseSidebar}>
                    <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                        <img src="/logo.png" alt="H" className="w-7 h-7 object-contain brightness-110" />
                    </div>
                    <div>
                        <p className="font-bold text-white tracking-tight leading-none">HIDAYAH</p>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-blue-400 opacity-80">
                            {PORTAL_LABEL[role] || 'Portal'}
                        </p>
                    </div>
                </Link>
            </div>

            {/* User */}
            <div className="px-4 py-4 border-b border-white/5">
                <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/5">
                    <div className="w-10 h-10 bg-primary text-white rounded-xl flex items-center justify-center font-bold shadow-lg flex-shrink-0 text-sm">
                        {user?.first_name?.[0]?.toUpperCase() || user?.username?.[0]?.toUpperCase() || '?'}
                    </div>
                    <div className="overflow-hidden">
                        <p className="text-white font-semibold text-sm truncate leading-none">
                            {user?.first_name} {user?.last_name}
                        </p>
                        <p className="text-slate-500 text-[11px] font-semibold uppercase tracking-wide mt-0.5 truncate">
                            {user?.username}
                        </p>
                    </div>
                </div>
            </div>

            {/* Nav */}
            <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-4 hide-scrollbar">
                {navGroups.map((group, i) => (
                    <SidebarGroup key={group.label || i} {...group} onClose={onCloseSidebar} />
                ))}
            </nav>

            {/* Footer */}
            <div className="p-4 border-t border-white/5 space-y-2">
                <button
                    onClick={onToggleTheme}
                    aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-semibold transition-all bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10"
                >
                    {isDark ? <Sun size={16} className="text-amber-400 shrink-0" /> : <Moon size={16} className="text-blue-400 shrink-0" />}
                    <span className="flex-1 text-left">{isDark ? 'Light Mode' : 'Dark Mode'}</span>
                    <div className={`w-10 h-5 rounded-full transition-all relative ${isDark ? 'bg-primary' : 'bg-slate-600'}`}>
                        <div className={`absolute top-0.5 w-4 h-4 bg-white dark:bg-slate-900 rounded-full shadow transition-all ${isDark ? 'left-5' : 'left-0.5'}`} />
                    </div>
                </button>

                <div className="flex items-center justify-between gap-2 px-2 py-1">
                    <NotificationCenter />
                    <LocaleSwitcher compact />
                </div>

                <Link
                    to="/"
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-semibold transition-all hover:bg-white/5 hover:text-white text-slate-300"
                >
                    <Home size={16} className="shrink-0" /><span>Home Page</span>
                </Link>

                <button
                    onClick={onLogout}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-semibold transition-all hover:bg-red-500/10 hover:text-red-400 text-slate-300"
                >
                    <LogOut size={16} className="shrink-0" /><span>Logout</span>
                </button>
            </div>
        </div>
    );
}
