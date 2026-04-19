import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from '../ui/Sidebar';

export interface ResponsiveSidebarItem {
  title: string;
  path: string;
  icon?: React.ReactNode;
  exact?: boolean;
}

interface ResponsiveSidebarLayoutProps {
  title: string;
  subtitle?: string;
  menuItems: ResponsiveSidebarItem[];
  groupLabel?: string;
  children: React.ReactNode;
  contentClassName?: string;
  viewportClassName?: string;
  sidebarClassName?: string;
  mainClassName?: string;
  extraSidebarContent?: React.ReactNode;
  footerContent?: React.ReactNode;
}

const ResponsiveSidebarLayoutContent: React.FC<ResponsiveSidebarLayoutProps> = ({
  title,
  subtitle,
  menuItems,
  groupLabel = 'Navigation',
  children,
  contentClassName = 'app-content-shell',
  viewportClassName = 'min-h-[calc(100vh-5rem)]',
  sidebarClassName = '',
  mainClassName = '',
  extraSidebarContent,
  footerContent,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { open, setOpen, isMobile } = useSidebar();

  const isActive = (item: ResponsiveSidebarItem) => {
    if (item.exact) return location.pathname === item.path;
    return location.pathname === item.path || location.pathname.startsWith(item.path + '/');
  };

  const handleNavigate = (path: string) => {
    navigate(path);
    if (isMobile) {
      setOpen(false);
    }
  };

  return (
    <div className={`flex w-full bg-gray-100 ${viewportClassName}`}>
      <Sidebar className={sidebarClassName}>
        <SidebarHeader>
          <div className="flex items-center gap-3">
            <SidebarTrigger />
            {open && (
              <div className="min-w-0 flex-1 overflow-hidden">
                <h2 className="truncate text-lg font-bold text-[#2d5016]">{title}</h2>
                {subtitle && (
                  <p className="truncate text-xs text-gray-500">{subtitle}</p>
                )}
              </div>
            )}
          </div>
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup label={groupLabel}>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem
                  key={item.path}
                  active={isActive(item)}
                  onClick={() => handleNavigate(item.path)}
                >
                  <SidebarMenuButton icon={item.icon}>
                    {item.title}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
          {extraSidebarContent}
        </SidebarContent>

        {footerContent ? <SidebarFooter>{footerContent}</SidebarFooter> : null}
      </Sidebar>

      <main className={`flex min-h-0 min-w-0 flex-1 flex-col bg-gray-50 ${mainClassName}`}>
        <div className="sticky top-0 z-20 border-b border-gray-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
          <div className="flex items-center gap-3">
            <SidebarTrigger />
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold text-[#2d5016]">{title}</h1>
              {subtitle && (
                <p className="truncate text-xs text-gray-500">{subtitle}</p>
              )}
            </div>
          </div>
        </div>

        <div className={`flex min-h-0 min-w-0 flex-1 flex-col ${contentClassName}`}>
          {children}
        </div>
      </main>
    </div>
  );
};

const ResponsiveSidebarLayout: React.FC<ResponsiveSidebarLayoutProps> = (props) => {
  return (
    <SidebarProvider defaultOpen={true}>
      <ResponsiveSidebarLayoutContent {...props} />
    </SidebarProvider>
  );
};

export default ResponsiveSidebarLayout;
