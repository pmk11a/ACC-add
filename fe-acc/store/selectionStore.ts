'use client';

import { create } from 'zustand';

interface SelectionState {
  selectedIds: Set<string>;
  toggleSelect: (myId: string) => void;
  selectAll: (myIds: string[]) => void;
  clearSelection: () => void;
}

export const useSelectionStore = create<SelectionState>((set) => ({
  selectedIds: new Set(),

  toggleSelect: (myId) =>
    set((state) => {
      const next = new Set(state.selectedIds);
      if (next.has(myId)) {
        next.delete(myId);
      } else {
        next.add(myId);
      }
      return { selectedIds: next };
    }),

  selectAll: (myIds) =>
    set({
      selectedIds: new Set(myIds),
    }),

  clearSelection: () =>
    set({
      selectedIds: new Set(),
    }),
}));