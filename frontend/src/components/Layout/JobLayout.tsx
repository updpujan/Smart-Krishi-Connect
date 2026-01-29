import React from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
    SidebarProvider,
    Sidebar,
    SidebarHeader,
    SidebarContent,
    SidebarGroup,
    SidebarMenu,
    SidebarMenuItem,
    SidebarMenuButton,
    SidebarTrigger,
    useSidebar,
} from '../ui/Sidebar';

const JobLayoutContent: React.FC = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { user } = useAuth();
    const { open } = useSidebar();

    const menuItems = [
        {
            title: 'Dashboard',
            path: '/job-portal/dashboard',
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
            ),
        },
        {
            title: 'Jobs',
            path: '/job-portal/jobs',
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
            ),
        },
        {
            title: 'My Jobs',
            path: '/job-portal/my-jobs',
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
            ),
        },
    ];

    return (
        <>
            <div className="flex w-full bg-gray-100 min-h-[calc(100vh-200px)] relative">
                <Sidebar className="h-full border-r border-gray-200">
                    <SidebarHeader>
                        <div className="flex items-center gap-3">
                            <SidebarTrigger />
                            {open && (
                                <div className="flex-1 overflow-hidden">
                                    <h2 className="text-lg font-bold text-[#2d5016] whitespace-nowrap">Job Portal</h2>
                                    {user && (
                                        <div className="text-xs text-gray-500 whitespace-nowrap truncate">
                                            {user.roles.includes('organization') ? 'Organization' : 'Farmer'}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </SidebarHeader>

                    <SidebarContent>
                        <SidebarGroup label="Manage">
                            <SidebarMenu>
                                {menuItems.map((item) => (
                                    <SidebarMenuItem
                                        key={item.path}
                                        active={location.pathname === item.path || location.pathname.startsWith(item.path + '/')}
                                        onClick={() => navigate(item.path)}
                                    >
                                        <SidebarMenuButton icon={item.icon}>
                                            {item.title}
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                ))}
                            </SidebarMenu>
                        </SidebarGroup>
                    </SidebarContent>
                </Sidebar>

                <main className="flex-1 overflow-y-auto bg-gray-50">
                    <Outlet />
                </main>
            </div>
        </>
    );
};

const JobLayout: React.FC = () => {
    return (
        <SidebarProvider defaultOpen={true}>
            <JobLayoutContent />
        </SidebarProvider>
    );
};

export default JobLayout;
