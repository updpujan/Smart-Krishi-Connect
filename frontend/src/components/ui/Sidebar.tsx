import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';

interface SidebarContextType {
  open: boolean;
  setOpen: (open: boolean) => void;
  toggle: () => void;
  close: () => void;
  isMobile: boolean;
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
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const mediaQuery = window.matchMedia('(max-width: 1023px)');

    const handleChange = (event: MediaQueryListEvent | MediaQueryList) => {
      const mobile = event.matches;
      setIsMobile(mobile);
      setOpen(mobile ? false : defaultOpen);
    };

    handleChange(mediaQuery);

    const listener = (event: MediaQueryListEvent) => handleChange(event);

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', listener);
      return () => mediaQuery.removeEventListener('change', listener);
    }

    mediaQuery.addListener(listener);
    return () => mediaQuery.removeListener(listener);
  }, [defaultOpen]);

  const toggle = () => setOpen((prev) => !prev);
  const close = () => setOpen(false);

  return (
    <SidebarContext.Provider value={{ open, setOpen, toggle, close, isMobile }}>
      {children}
    </SidebarContext.Provider>
  );
};

interface SidebarProps {
  children: ReactNode;
  className?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({ children, className = '' }) => {
  const { open, close, isMobile } = useSidebar();

  if (isMobile) {
    return (
      <>
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={close}
          className={`app-overlay z-30 transition-opacity duration-300 lg:hidden ${open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'}`}
        />
        <aside
          className={`fixed inset-y-0 left-0 z-40 flex h-screen w-[min(20rem,85vw)] flex-col border-r border-[#d7e4c8] bg-[#f9fbf4] text-gray-800 shadow-2xl transition-transform duration-300 lg:hidden ${open ? 'translate-x-0' : '-translate-x-full'} ${className}`}
        >
          {children}
        </aside>
      </>
    );
  }

  return (
    <aside
      className={`hidden border-r border-[#d7e4c8] bg-[#f9fbf4] text-gray-800 transition-all duration-300 lg:flex lg:flex-col ${open ? 'lg:w-64' : 'lg:w-16'} ${className}`}
    >
      {children}
    </aside>
  );
};

export const SidebarHeader: React.FC<{ children: ReactNode }> = ({ children }) => {
  return <div className="border-b border-[#dbe5cf] p-4">{children}</div>;
};

export const SidebarContent: React.FC<{ children: ReactNode }> = ({ children }) => {
  return <div className="flex-1 overflow-y-auto py-2">{children}</div>;
};

export const SidebarFooter: React.FC<{ children: ReactNode }> = ({ children }) => {
  return <div className="border-t border-[#dbe5cf] p-4">{children}</div>;
};

export const SidebarGroup: React.FC<{ children: ReactNode; label?: string }> = ({ children, label }) => {
  const { open } = useSidebar();

  return (
    <div className="px-2 py-2">
      {label && open && (
        <div className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-[#728166]">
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
        : 'text-gray-600 hover:bg-[#eef4e3] hover:text-[#213114]'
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
  const { toggle, open } = useSidebar();

  return (
    <button
      onClick={toggle}
      type="button"
      aria-expanded={open}
      className="rounded-lg p-2 transition-colors hover:bg-[#eef4e3]"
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
            : 'text-gray-600 hover:bg-[#eef4e3] hover:text-[#213114]'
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
      {expanded && sidebarOpen && <div className="ml-4 mt-1 space-y-1 border-l-2 border-[#d7e4c8] pl-2">{children}</div>}
    </div>
  );
};
