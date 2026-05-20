/**
 * Acc — TanStack Query Hooks for Dynamic Rendering
 *
 * Acc uses GenericTableRenderer, not per-module hooks.
 * This file documents the TanStack Query pattern for Acc.
 *
 * Key difference from KSP:
 * - KSP: `use{Module}s(params)` per-module hooks
 * - Acc: `useTransList(kodeMenu)` generic hook that works for ALL modules
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

// ============================================================================
// GENERIC TRANSACTION HOOKS (Acc — works for all KODEMENU)
// ============================================================================

/**
 * Get transaction list by KODEMENU
 * Works for ALL modules — GenericTableRenderer uses this
 *
 * Usage:
 * const { data, isLoading } = useTransList('JV001');
 * data?.columns  → column definitions
 * data?.rows    → transaction rows
 */
export const useTransList = (kodeMenu: string) => {
  return useQuery({
    queryKey: ['trans', kodeMenu],
    queryFn: () => api.get(`/api/trans/${kodeMenu}`),
    // api.ts already returns parsed JSON — no .data.data needed
  });
};

/**
 * Get transaction detail by KODEMENU + MyID
 *
 * Usage:
 * const { data } = useTransDetail('JV001', 'abc123');
 * data?.columns  → column definitions
 * data?.row      → single row object
 */
export const useTransDetail = (kodeMenu: string, myId: string) => {
  return useQuery({
    queryKey: ['trans', kodeMenu, myId],
    queryFn: () => api.get(`/api/trans/${kodeMenu}/${myId}`),
    enabled: !!kodeMenu && !!myId,
  });
};

/**
 * Refresh transaction list
 * Invalidates all trans queries (works for any kodeMenu)
 */
export const useRefreshTrans = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (kodeMenu: string) =>
      Promise.resolve(kodeMenu), // API call if needed, or just invalidate
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trans'] });
    },
  });
};

// ============================================================================
// APPROVAL HOOKS
// ============================================================================

/**
 * Approve single transaction
 * From Delphi: BitBtn1Click (Otorisasi)
 */
export const useApprove = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ kodeMenu, myId }: { kodeMenu: string; myId: string }) =>
      api.request(`/api/trans/${kodeMenu}/${myId}/approve`, { method: 'POST' }),
    onSuccess: (_, { kodeMenu }) => {
      queryClient.invalidateQueries({ queryKey: ['trans', kodeMenu] });
    },
  });
};

/**
 * Batch approve multiple transactions
 * From Delphi: cxGrid batch selection → batch approve button
 */
export const useBatchApprove = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (myIds: string[]) =>
      api.request('/api/trans/batch-approve', {
        method: 'POST',
        body: JSON.stringify({ myIds }),
      }),
    onSuccess: () => {
      // Invalidate ALL trans queries (any kodeMenu may have changed)
      queryClient.invalidateQueries({ queryKey: ['trans'] });
    },
  });
};

/**
 * Cancel transaction (batalkan otorisasi)
 * From Delphi: BitBtn2Click (Batal)
 */
export const useCancel = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      kodeMenu,
      myId,
      reason,
    }: {
      kodeMenu: string;
      myId: string;
      reason?: string;
    }) =>
      api.request(`/api/trans/${kodeMenu}/${myId}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }),
    onSuccess: (_, { kodeMenu }) => {
      queryClient.invalidateQueries({ queryKey: ['trans', kodeMenu] });
    },
  });
};

/**
 * Reject transaction (tolak)
 * From Delphi: reject button in approval flow
 */
export const useReject = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      kodeMenu,
      myId,
      reason,
    }: {
      kodeMenu: string;
      myId: string;
      reason: string;
    }) =>
      api.request(`/api/trans/${kodeMenu}/${myId}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }),
    onSuccess: (_, { kodeMenu }) => {
      queryClient.invalidateQueries({ queryKey: ['trans', kodeMenu] });
    },
  });
};

// ============================================================================
// SPECIAL: PER-MODULE HOOKS (only when GenericTableRenderer not enough)
// ============================================================================

/**
 * Only create per-module hooks if the module has SPECIAL logic
 * that cannot be handled by generic useTransList/useApprove.
 *
 * Example: Custom filter parameters, module-specific actions
 */
export const useModuleSpecificHook = (params: {
  kodeMenu: string;
  customParam: string;
}) => {
  return useQuery({
    queryKey: ['trans', params.kodeMenu, 'custom', params.customParam],
    queryFn: () =>
      api.get(`/api/trans/${params.kodeMenu}?filter=${params.customParam}`),
  });
};

// ============================================================================
// PRINT / EXPORT HOOKS
// ============================================================================

/**
 * Get print preview data
 */
export const useTransPrint = (kodeMenu: string, myId: string) => {
  return useQuery({
    queryKey: ['trans', kodeMenu, 'print', myId],
    queryFn: () => api.get(`/api/trans/${kodeMenu}/${myId}/print`),
    enabled: false, // Manual trigger only
  });
};

/**
 * Export to Excel/PDF
 */
export const useExportTrans = () => {
  return useMutation({
    mutationFn: ({
      kodeMenu,
      format,
    }: {
      kodeMenu: string;
      format: 'excel' | 'pdf';
    }) =>
      api.request(`/api/trans/${kodeMenu}/export`, {
        method: 'POST',
        body: JSON.stringify({ format }),
      }),
  });
};

// ============================================================================
// ACC SPECIFIC: res.data NOTE
// ============================================================================

/**
 * IMPORTANT: Acc uses fetch (via api.ts), NOT axios.
 *
 * KSP pattern (NOT used):
 *   .then(res => res.data.data)  // axios returns wrapped response
 *
 * Acc pattern (CORRECT):
 *   const res = await api.get('/api/trans/JV001');
 *   res.columns;  // api.ts already parses JSON
 *   res.rows;
 *
 * The api.ts request() method:
 *   private async request<T>(endpoint, options): Promise<T> {
 *     const response = await fetch(...);
 *     return response.json();  // ← Already parsed!
 *   }
 */