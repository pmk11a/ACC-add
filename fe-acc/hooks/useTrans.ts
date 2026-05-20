import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

// ─────────────────────────────────────────────
// Query hooks
// ─────────────────────────────────────────────

export function useTransList(kodeMenu: string, period: string) {
  return useQuery({
    queryKey: ['trans', kodeMenu, period],
    queryFn: async () => {
      return api.getTrans(kodeMenu, period);
    },
    enabled: !!kodeMenu && !!period && period.includes('-'),
  });
}

export function useTransDetail(kodeMenu: string, myId: string) {
  return useQuery({
    queryKey: ['trans', kodeMenu, myId],
    queryFn: () => api.getTransDetail(kodeMenu, myId),
    enabled: !!kodeMenu && !!myId,
  });
}

// ─────────────────────────────────────────────
// Mutation hooks
// ─────────────────────────────────────────────

export function useApproveTrans() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ kodeMenu, myId }: { kodeMenu: string; myId: string }) =>
      api.approveTrans(kodeMenu, myId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['trans'] });
    },
  });
}

export function useBatchApprove() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (myIds: string[]) => api.batchApprove(myIds),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['trans'] });
    },
  });
}

export function useCancelTrans() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ kodeMenu, myId }: { kodeMenu: string; myId: string }) =>
      api.cancelTrans(kodeMenu, myId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['trans'] });
    },
  });
}

export function useBatchCancel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (myIds: string[]) => api.batchCancel(myIds),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['trans'] });
    },
  });
}

export function useUpdateTrans() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      kodeMenu,
      myId,
      fields,
    }: {
      kodeMenu: string;
      myId: string;
      fields: Record<string, unknown>;
    }) => api.updateTrans(kodeMenu, myId, fields),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['trans'] });
    },
  });
}

export function useUpdateTransLine() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      kodeMenu,
      myId,
      urut,
      choice,
      fields,
    }: {
      kodeMenu: string;
      myId: string;
      urut: number;
      choice: string;
      fields: Record<string, unknown>;
    }) => api.updateTransLine(kodeMenu, myId, urut, choice, fields),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['trans'] });
    },
  });
}

export function useJournalLines(kodeMenu: string, myId: string) {
  return useQuery({
    queryKey: ['journal-lines', kodeMenu, myId],
    queryFn: () => api.getJournalLines(kodeMenu, myId),
    enabled: !!kodeMenu && !!myId,
    staleTime: 1000 * 60 * 5, // 5 min — journal lines rarely change
  });
}