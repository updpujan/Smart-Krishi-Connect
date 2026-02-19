import React, { createContext, useContext, useState, ReactNode } from 'react';

interface SidebarContextType {
  open: boolean;
  setOpen: (open: boolean) => void;
  toggle: () => void;
}

const SidebarContext = createContext<SidebarContextType | undefined>(undefined);

export const useSidebar = () => {
  const context = useContext(SidebarContext);
  if (!context) {
    throw new Error('useSidebar must be used within a SidebarProvider');
  }
  return context;
};

interface SidebarProviderProps {
  children: ReactNode;
  defaultOpen?: boolean;
}

export const SidebarProvider: React.FC<SidebarProviderProps> = ({ children, defaultOpen = true }) => {
  const [open, setOpen] = useState(defaultOpen);

  const toggle = () => setOpen((prev) => !prev);

  return (
    <SidebarContext.Provider value={{ open, setOpen, toggle }}>
      {children}
    </SidebarContext.Provider>
  );
};

interface SidebarProps {
  children: ReactNode;
  className?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({ children, className = '' }) => {
  const { open } = useSidebar();

  return (
    <aside
      className={`bg-white border-r border-gray-200 text-gray-800 transition-all duration-300 flex flex-col h-full ${open ? 'w-64' : 'w-16'
        } ${className}`}
    >
      {children}
    </aside>
  );
};

export const SidebarHeader: React.FC<{ children: ReactNode }> = ({ children }) => {
  return <div className="p-4 border-b border-gray-200">{children}</div>;
};

export const SidebarContent: React.FC<{ children: ReactNode }> = ({ children }) => {
  return <div className="flex-1 overflow-y-auto py-2">{children}</div>;
};

export const SidebarFooter: React.FC<{ children: ReactNode }> = ({ children }) => {
  return <div className="p-4 border-t border-gray-200">{children}</div>;
};

export const SidebarGroup: React.FC<{ children: ReactNode; label?: string }> = ({ children, label }) => {
  const { open } = useSidebar();

  return (
    <div className="px-2 py-2">
      {label && open && (
        <div className="px-3 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wider">
          {label}
        </div>
      )}
      {children}
    </div>
  );
};

export const SidebarMenu: React.FC<{ children: ReactNode }> = ({ children }) => {
  return <nav className="space-y-1">{children}</nav>;
};

interface SidebarMenuItemProps {
  children: ReactNode;
  active?: boolean;
  onClick?: () => void;
}

export const SidebarMenuItem: React.FC<SidebarMenuItemProps> = ({ children, active, onClick }) => {
  return (
    <div
      onClick={onClick}
      className={`px-3 py-2 rounded-lg cursor-pointer transition-colors ${active
        ? 'bg-[#2d5016] text-white'
        : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
        }`}
    >
      {children}
    </div>
  );
};

interface SidebarMenuButtonProps {
  children: ReactNode;
  icon?: ReactNode;
  asChild?: boolean;
}

export const SidebarMenuButton: React.FC<SidebarMenuButtonProps> = ({ children, icon, asChild }) => {
  const { open } = useSidebar();

  if (asChild) {
    return <>{children}</>;
  }

  return (
    <div className="flex items-center gap-3">
      {icon && <span className="flex-shrink-0">{icon}</span>}
      {open && <span className="flex-1">{children}</span>}
    </div>
  );
};

export const SidebarTrigger: React.FC = () => {
  const { toggle } = useSidebar();

  return (
    <button
      onClick={toggle}
      className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
      aria-label="Toggle sidebar"
    >
      <svg
        className="w-5 h-5"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M4 6h16M4 12h16M4 18h16"
        />
      </svg>
    </button>
  );
};

interface SidebarMenuSubProps {
  children: ReactNode;
  label: string;
  icon?: ReactNode;
  defaultOpen?: boolean;
  isActive?: boolean;
}

export const SidebarMenuSub: React.FC<SidebarMenuSubProps> = ({ children, label, icon, defaultOpen = false, isActive = false }) => {
  const [expanded, setExpanded] = useState(defaultOpen);
  const { open: sidebarOpen } = useSidebar();

  return (
    <div>
      <div
        onClick={() => setExpanded(!expanded)}
        className={`px-3 py-2 rounded-lg cursor-pointer transition-colors flex items-center justify-between ${isActive
            ? 'bg-[#2d5016]/10 text-[#2d5016]'
            : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
          }`}
      >
        <div className="flex items-center gap-3">
          {icon && <span className="flex-shrink-0">{icon}</span>}
          {sidebarOpen && <span className="flex-1">{label}</span>}
        </div>
        {sidebarOpen && (
          <svg
            className={`w-4 h-4 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        )}
      </div>
      {expanded && sidebarOpen && (
        <div className="ml-4 mt-1 space-y-1 border-l-2 border-gray-200 pl-2">
          {children}
        </div>
      )}
    </div>
  );
};
