'use client';

import React, { useEffect } from 'react';
import { useAuthStore } from '../store/auth';
import { useSocketStore } from '../store/socket';
import { getTokens } from '../utils/api';

export default function Providers({ children }: { children: React.ReactNode }) {
  const { initialize, user, isAuthenticated, loading } = useAuthStore();
  const { connectSocket, disconnectSocket } = useSocketStore();

  // Initialize auth
  useEffect(() => {
    initialize();
  }, [initialize]);

  // Connect socket when authenticated
  useEffect(() => {
    const { accessToken } = getTokens();
    if (isAuthenticated && accessToken) {
      connectSocket(accessToken);
    } else {
      disconnectSocket();
    }
  }, [isAuthenticated, connectSocket, disconnectSocket]);

  // Sync theme
  useEffect(() => {
    if (user?.settings?.theme) {
      const theme = user.settings.theme;
      if (theme === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    } else {
      // Default to dark mode
      document.documentElement.classList.add('dark');
    }
  }, [user?.settings?.theme]);

  if (loading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[#0b0f19] text-white">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 rounded-full border-4 border-emerald-500 border-t-transparent animate-spin"></div>
          <p className="text-sm font-semibold tracking-wider text-slate-400">LOADING PLATFORM...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
