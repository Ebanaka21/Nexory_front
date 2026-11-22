import React from 'react';

export interface SidebarItem {
  icon: string;
  label: string;
  path: string;
  badge?: number;
  onClick?: () => void;
}

export interface SidebarProps {
  items: SidebarItem[];
  currentPath: string;
}

export const Sidebar: React.FC<SidebarProps> = ({ items, currentPath }) => {
  const handleNavigation = (item: SidebarItem) => {
    if (item.onClick) item.onClick();
    else window.location.href = item.path;
  };

  return (
    <nav className="h-full flex flex-col items-center z-50">
      {/* Glass Container */}
      <div className="h-full flex flex-col gap-3 px-3 py-4 bg-[#0b0610]/60 backdrop-blur-xl border border-white/5 rounded-[24px] shadow-lg">
        {items.map((item, idx) => {
          const isActive = currentPath === item.path;
          return (
            <div key={idx} className="relative group">
              {/* Active Indicator */}
              {isActive && (
                <div className="absolute -left-1 top-1/2 -translate-y-1/2 w-1 h-8 bg-[#5865f2] rounded-full shadow-[0_0_12px_#5865f2]" />
              )}

              <button
                onClick={() => handleNavigation(item)}
                className={`
                  w-10 h-10 rounded-[14px] flex items-center justify-center text-xl transition-all duration-300 ease-out relative
                  ${isActive
                    ? 'bg-white/10 text-white shadow-inner'
                    : 'text-[#8a8e94] hover:bg-white/5 hover:text-white hover:scale-110'
                  }
                `}
              >
                <i className={`bx ${item.icon}`} />

                {/* Badge */}
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-2 -right-2 min-w-[20px] h-5 flex items-center justify-center bg-[#ed4245] text-white text-[10px] font-bold rounded-full border-[3px] border-[#18191c] shadow-sm">
                    {item.badge}
                  </span>
                )}
              </button>

              {/* Tooltip */}
              <div className="absolute left-full top-1/2 -translate-y-1/2 ml-4 px-3 py-1.5 bg-[#1e1f22]/90 backdrop-blur-md border border-white/10 text-white text-xs font-medium rounded-lg opacity-0 translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300 pointer-events-none whitespace-nowrap z-50 shadow-xl">
                {item.label}
              </div>
            </div>
          );
        })}
      </div>
    </nav>
  );
};

export default Sidebar;