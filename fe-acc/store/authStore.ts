'use client';

import { create } from 'zustand';
import { User } from '@/lib/types';
import { api } from '@/lib/api';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  login: (userid: string, password: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  clearError: () => void;
  error: string | null;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: true,
  error: null,

  login: async (userid: string, password: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await api.login({ userid, password });
      if (response.success && response.user) {
        set({
          user: response.user,
          token: response.token || null,
          isAuthenticated: true,
          isLoading: false,
          error: null,
        });
        return { success: true };
      }
      set({ isLoading: false, error: response.message || 'Login failed' });
      return { success: false, message: response.message || 'Login failed' };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Login failed';
      if (err instanceof Error && err.message.includes('401')) {
        set({ isLoading: false, isAuthenticated: false });
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
        return { success: false, message: 'Session expired. Please login again.' };
      }
      set({ isLoading: false, error: message });
      return { success: false, message };
    }
  },

  logout: async () => {
    set({ isLoading: true });
    await api.logout();
    set({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
    });
  },

  checkAuth: async () => {
    set({ isLoading: true });
    try {
      if (api.isAuthenticated()) {
        const response = await api.me();
        if (response.success && response.user) {
          set({
            user: response.user,
            token: api.getToken(),
            isAuthenticated: true,
            isLoading: false,
          });
          return;
        }
      }
      set({ isLoading: false, isAuthenticated: false });
    } catch {
      set({ isLoading: false, isAuthenticated: false });
    }
  },

  clearError: () => set({ error: null }),
}));