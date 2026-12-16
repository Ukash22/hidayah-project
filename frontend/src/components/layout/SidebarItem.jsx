import { NavLink } from 'react-router-dom';

export default function SidebarItem({ to, icon, label, badge, end = false, onClose }) {
    const IconComponent = typeof icon === 'function' || (typeof icon === 'object' && icon !== null && !('$$typeof' in icon && icon.type))
        ? icon
        : null;

    return (
        <NavLink to={to} end={end} className="block" onClick={onClose}>
            {({ isActive }) => (
                <span className={`flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                        ? 'bg-primary text-white shadow-lg shadow-primary/25'
                        : 'hover:bg-primary/15 hover:text-white text-slate-300'
                }`}>
                    <span className="flex items-center justify-center w-5 h-5 shrink-0">
                        {IconComponent ? <IconComponent size={17} /> : icon}
                    </span>
                    <span className="flex-1 text-left truncate">{label}</span>
                    {badge > 0 && (
                        <span className={`min-w-[20px] h-5 px-1.5 rounded-full text-[9px] font-bold flex items-center justify-center ${
                            isActive ? 'bg-white/20 text-white' : 'bg-primary/20 text-blue-400'
                        }`}>
                            {badge}
                        </span>
                    )}
                </span>
            )}
        </NavLink>
    );
}
