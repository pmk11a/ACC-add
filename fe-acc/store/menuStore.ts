'use client';

import { create } from 'zustand';
import { MenuItem } from '@/lib/types';

interface MenuState {
  isCollapsed: boolean;
  isMobileOpen: boolean;
  menus: MenuItem[];
  isLoadingMenus: boolean;

  toggleCollapse: () => void;
  toggleMobile: () => void;
  closeMobile: () => void;
  setMenus: (menus: MenuItem[]) => void;
  setLoadingMenus: (loading: boolean) => void;
}

export const useMenuStore = create<MenuState>((set) => ({
  isCollapsed: false,
  isMobileOpen: false,
  menus: [],
  isLoadingMenus: false,

  toggleCollapse: () => set((state) => ({ isCollapsed: !state.isCollapsed })),
  toggleMobile: () => set((state) => ({ isMobileOpen: !state.isMobileOpen })),
  closeMobile: () => set({ isMobileOpen: false }),
  setMenus: (menus) => set({ menus }),
  setLoadingMenus: (loading) => set({ isLoadingMenus: loading }),
}));