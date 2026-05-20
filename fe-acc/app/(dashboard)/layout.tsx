'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/Sidebar';
import { useAuthStore } from '@/store/authStore';
import { useMenuStore } from '@/store/menuStore';
import { Providers } from '@/components/Providers';

function LogOutIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const auth = useAuthStore();
  const menu = useMenuStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    auth.checkAuth();
  }, []);

  useEffect(() => {
    if (mounted && !auth.isLoading && !auth.isAuthenticated) {
      router.push('/login');
    }
  }, [mounted, auth.isLoading, auth.isAuthenticated, router]);

  if (!mounted || auth.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (!auth.isAuthenticated) {
    return null;
  }

  // Determine sidebar margin based on state
  const getMarginClass = () => {
    if (menu.isMobileOpen) return 'md:ml-64';
    if (menu.isCollapsed) return 'md:ml-16';
    return 'md:ml-64';
  };

  return (
    <Providers>
      <div className="min-h-screen bg-gray-50">
        <Sidebar />
        <div className={`transition-all duration-300 min-h-screen ${getMarginClass()}`}>
          {/* Top bar with user info + logout */}
          <div className="h-14 bg-white border-b border-gray-200 px-6 flex items-center justify-between sticky top-0 z-30">
            <div className="text-sm text-gray-500">
              {/* Current page indicator could go here */}
            </div>
            <div className="flex items-center gap-3">
              {auth.user && (
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center text-white font-semibold text-xs">
                    {auth.user.nama?.charAt(0)?.toUpperCase() || auth.user.userid?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                  <div className="text-sm">
                    <span className="text-gray-500">Login sebagai </span>
                    <span className="font-medium text-gray-800">{auth.user.userid}</span>
                    {auth.user.nama && (
                      <span className="text-gray-400 text-xs ml-1">({auth.user.nama})</span>
                    )}
                  </div>
                </div>
              )}
              <button
                onClick={async () => {
                  if (confirm('Logout dari aplikasi?')) {
                    await auth.logout();
                    router.push('/login');
                  }
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-red-300 hover:bg-red-50 text-red-600 rounded-md text-xs font-medium transition-colors"
              >
                <LogOutIcon />
                Logout
              </button>
            </div>
          </div>
          {/* Mobile header spacer */}
          <div className="h-14 md:hidden" />
          <div className="p-4 md:p-8">
            {children}
          </div>
        </div>
      </div>
    </Providers>
  );
}