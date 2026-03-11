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

const ForumLayoutContent: React.FC = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { user, isAuthenticated } = useAuth();
    const { open } = useSidebar();

    const menuItems = [
        {
            title: 'All Posts',
            path: '/community/all',
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
            ),
        },
        {
            title: 'Q/A',
            path: '/community/qa',
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
            ),
        },
        {
            title: 'Discussion',
            path: '/community/discussion',
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a1.994 1.994 0 01-1.414-.586m0 0L11 14h4a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2v4l.586-.586z" />
                </svg>
            ),
        },
        {
            title: 'Articles',
            path: '/community/articles',
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
            ),
        },
        ...(isAuthenticated ? [{
            title: 'My Posts',
            path: '/community/my-posts',
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
            ),
        }] : []),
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
                                    <h2 className="text-lg font-bold text-[#2d5016] whitespace-nowrap">Community Forum</h2>
                                    {user && (
                                        <div className="text-xs text-gray-500 whitespace-nowrap truncate">
                                            {user.name}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </SidebarHeader>

                    <SidebarContent>
                        <SidebarGroup label="Browse">
                            <SidebarMenu>
                                {menuItems.map((item) => (
                                    <SidebarMenuItem
                                        key={item.path}
                                        active={location.pathname === item.path}
                                        onClick={() => navigate(item.path)}
                                    >
                                        <SidebarMenuButton icon={item.icon}>
                                            {item.title}
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                ))}
                            </SidebarMenu>
                        </SidebarGroup>

                        {isAuthenticated && (
                            <SidebarGroup label="Actions">
                                <SidebarMenu>
                                    <SidebarMenuItem
                                        active={location.pathname === '/community/create'}
                                        onClick={() => navigate('/community/create')}
                                    >
                                        <SidebarMenuButton icon={
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                            </svg>
                                        }>
                                            Create Post
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                </SidebarMenu>
                            </SidebarGroup>
                        )}
                    </SidebarContent>
                </Sidebar>

                <main className="flex-1 overflow-y-auto bg-gray-50">
                    <Outlet />
                </main>
            </div>
        </>
    );
};

const ForumLayout: React.FC = () => {
    return (
        <SidebarProvider defaultOpen={true}>
            <ForumLayoutContent />
        </SidebarProvider>
    );
};

export default ForumLayout;
