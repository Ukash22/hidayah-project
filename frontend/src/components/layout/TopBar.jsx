import { Sun, Moon, Menu } from 'lucide-react';
import NotificationCenter from '../NotificationCenter';
import LocaleSwitcher from '../LocaleSwitcher';

export default function TopBar({ onMenuOpen, isDark, onToggleTheme }) {
    const hamBg = isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800';
    const hamIcon = isDark ? 'text-blue-400' : 'text-primary';
    const textColor = isDark ? 'text-slate-100' : 'text-slate-900 dark:text-slate-100';
    const headerBg = isDark ? 'bg-slate-900 border-slate-800' : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800';

    return (
        <header className={`md:hidden sticky top-0 z-50 ${headerBg} border-b px-4 py-3 flex items-center justify-between shadow-sm`}>
            <button
                onClick={onMenuOpen}
                aria-label="Open navigation menu"
                className={`p-2.5 rounded-xl ${hamBg} transition-all active:scale-90`}
            >
                <Menu size={20} className={hamIcon} />
            </button>

            <div className="flex items-center gap-2">
                <img src="/logo.png" alt="Hidayah" className="w-8 h-8 object-contain" />
                <span className={`font-bold ${textColor} tracking-tight`}>HIDAYAH</span>
            </div>

            <div className="flex items-center gap-1.5">
                <LocaleSwitcher compact />
                <button
                    onClick={onToggleTheme}
                    aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                    className={`p-2 rounded-xl ${hamBg} transition-all`}
                >
                    {isDark ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} className={hamIcon} />}
                </button>
                <NotificationCenter />
            </div>
        </header>
    );
}
