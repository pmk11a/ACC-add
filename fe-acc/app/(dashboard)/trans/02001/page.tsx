'use client';

import { useState, useCallback, useRef } from 'react';
import { useTransList, useBatchApprove, useBatchCancel, useCancelTrans } from '@/hooks/useTrans';
import { api } from '@/lib/api';
import GenericTableRenderer, {
  toggleId,
  ExpandedRowData,
  JournalLine,
} from '@/components/GenericTableRenderer';
import { toast } from 'react-toastify';

const KODE_MENU = '02001';

interface PeriodSelectorProps {
  value: string;
  onChange: (v: string) => void;
}

function PeriodSelector({ value, onChange }: PeriodSelectorProps) {
  // Track selections in refs — always gives latest value (no stale state)
  const yearRef = useRef(value.slice(0, 4));
  const monthRef = useRef(value.slice(5, 7));

  const handleChange = () => {
    const newPeriod = `${yearRef.current}-${monthRef.current.padStart(2, '0')}`;
    onChange(newPeriod);
  };

  const months = [
    { v: '01', l: 'Januari' },
    { v: '02', l: 'Februari' },
    { v: '03', l: 'Maret' },
    { v: '04', l: 'April' },
    { v: '05', l: 'Mei' },
    { v: '06', l: 'Juni' },
    { v: '07', l: 'Juli' },
    { v: '08', l: 'Agustus' },
    { v: '09', l: 'September' },
    { v: '10', l: 'Oktober' },
    { v: '11', l: 'November' },
    { v: '12', l: 'Desember' },
  ];

  return (
    <div className="flex items-center gap-2">
      <select
        value={monthRef.current}
        onChange={(e) => {
          monthRef.current = e.target.value;
          handleChange();
        }}
        className="border border-gray-300 rounded px-2 py-1 text-sm"
      >
        {months.map((m) => (
          <option key={m.v} value={m.v}>{m.l}</option>
        ))}
      </select>
      <select
        value={yearRef.current}
        onChange={(e) => {
          yearRef.current = e.target.value;
          handleChange();
        }}
        className="border border-gray-300 rounded px-2 py-1 text-sm"
      >
        {Array.from({ length: new Date().getFullYear() - 2010 + 1 }, (_, i) => 2010 + i).map(
          (y) => (
            <option key={y} value={String(y)}>{y}</option>
          )
        )}
      </select>
    </div>
  );
}

interface ToolbarProps {
  selectedCount: number;
  onBatchApprove: () => void;
  onBatchCancel: () => void;
  onRefresh: () => void;
  onNew?: () => void;
}

function Toolbar({ selectedCount, onBatchApprove, onBatchCancel, onRefresh }: ToolbarProps) {
  return (
    <div className="flex items-center gap-2">
      {selectedCount > 0 && (
        <>
          <button
            onClick={onBatchApprove}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 rounded text-sm font-medium transition-colors"
          >
            Otorisasi Terpilih ({selectedCount})
          </button>
          <button
            onClick={onBatchCancel}
            className="bg-red-600 hover:bg-red-700 text-white px-4 py-1.5 rounded text-sm font-medium transition-colors"
          >
            Batalkan Terpilih ({selectedCount})
          </button>
        </>
      )}
      <button
        onClick={onRefresh}
        className="border border-gray-300 hover:bg-gray-50 px-4 py-1.5 rounded text-sm transition-colors"
      >
        Refresh
      </button>
    </div>
  );
}

export default function KasBankPage() {
  const [period, setPeriod] = useState('2021-08');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showBatch, setShowBatch] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const { data, isLoading, refetch } = useTransList(KODE_MENU, period);
  const batchApprove = useBatchApprove();
  const batchCancel = useBatchCancel();
  const cancelTrans = useCancelTrans();

  const handleToggleSelect = useCallback(
    (myIdOrSet: string | Set<string>) => {
      if (typeof myIdOrSet === 'string') {
        setSelectedIds((prev) => toggleId(prev, myIdOrSet));
      } else {
        setSelectedIds(myIdOrSet);
      }
    },
    []
  );

  const handleExpand = useCallback(
    async (myId: string): Promise<ExpandedRowData> => {
      // Fetch journal lines via api client (handles token + auth automatically)
      const result = await api.getJournalLines(KODE_MENU, myId);

      // Find row's otorisasi data from the list response
      const row = data?.rows.find((r: any) => String(r.MyID) === myId);
      const otorisasiData = (row || {}) as Record<string, unknown>;

      return {
        lines: (result.lines ?? []) as unknown as JournalLine[],
        otorisasi: [],
        // Otorisasi fields
        IsOtorisasi1: otorisasiData.IsOtorisasi1 as number | undefined,
        IsOtorisasi2: otorisasiData.IsOtorisasi2 as number | undefined,
        IsOtorisasi3: otorisasiData.IsOtorisasi3 as number | undefined,
        IsOtorisasi4: otorisasiData.IsOtorisasi4 as number | undefined,
        IsOtorisasi5: otorisasiData.IsOtorisasi5 as number | undefined,
        OtoUser1: otorisasiData.OtoUser1 as string | undefined,
        OtoUser2: otorisasiData.OtoUser2 as string | undefined,
        OtoUser3: otorisasiData.OtoUser3 as string | undefined,
        OtoUser4: otorisasiData.OtoUser4 as string | undefined,
        OtoUser5: otorisasiData.OtoUser5 as string | undefined,
        TglOto1: otorisasiData.TglOto1 as string | undefined,
        TglOto2: otorisasiData.TglOto2 as string | undefined,
        TglOto3: otorisasiData.TglOto3 as string | undefined,
        TglOto4: otorisasiData.TglOto4 as string | undefined,
        TglOto5: otorisasiData.TglOto5 as string | undefined,
      };
    },
    [data, KODE_MENU]
  );

  const handleApprove = useCallback(
    async (myId: string) => {
      const result = await api.approveTrans(KODE_MENU, myId);

      if (result.success) {
        toast.success(result.message || 'Otorisasi berhasil');
        setExpandedIds((prev) => {
          const next = new Set(prev);
          next.delete(myId);
          return next;
        });
        refetch();
      } else {
        // Show specific message based on error code
        const msg = result.message || 'Gagal otorisasi';
        if (result.code === 'ALREADY_APPROVED') {
          toast.warn(msg);
        } else if (result.code === 'PERIOD_LOCKED') {
          toast.warn(msg);
        } else {
          toast.error(msg);
        }
      }
    },
    [KODE_MENU, refetch]
  );

  const handleBatalkan = useCallback(
    async (myId: string) => {
      if (!confirm('Batalkan otorisasi transaksi ini?')) return;
      const result = await api.cancelTrans(KODE_MENU, myId);

      if (result.success) {
        toast.success('Otorisasi dibatalkan');
        setExpandedIds((prev) => {
          const next = new Set(prev);
          next.delete(myId);
          return next;
        });
        refetch();
      } else {
        toast.error(result.message || 'Gagal membatalkan');
      }
    },
    [KODE_MENU, refetch]
  );

  const handleBatchApprove = async () => {
    if (selectedIds.size === 0) return;

    const myIds = [...selectedIds];
    const result = await batchApprove.mutateAsync(myIds);

    if (result.success) {
      toast.success(result.message);
      setSelectedIds(new Set());
      refetch();
    } else {
      toast.error(result.message || 'Batch approve gagal');
    }
  };

  const handleBatchCancel = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`Batalkan otorisasi ${selectedIds.size} transaksi ini?`)) return;

    const myIds = [...selectedIds];
    const result = await batchCancel.mutateAsync(myIds);

    if (result.success) {
      toast.success(result.message);
      setSelectedIds(new Set());
      refetch();
    } else {
      toast.error(result.message || 'Batch batal gagal');
    }
  };

  const handleRowClick = (row: Record<string, unknown>) => {
    const myId = String(row.MyID ?? '');
    if (myId) {
      window.location.href = `/trans/${KODE_MENU}/${encodeURIComponent(myId)}`;
    }
  };

  const columns = data?.columns ?? [];
  const rows = data?.rows ?? [];

  return (
    <div className="p-6">
      {/* Page header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Kas &amp; Bank</h1>
        <p className="text-gray-500 text-sm mt-1">
          Modul transaksi kas dan bank — KODEMENU: {KODE_MENU}
        </p>
      </div>

      {/* Controls bar */}
      <div className="flex items-center justify-between mb-4">
        <PeriodSelector value={period} onChange={setPeriod} />
        <Toolbar
          selectedCount={selectedIds.size}
          onBatchApprove={handleBatchApprove}
          onBatchCancel={handleBatchCancel}
          onRefresh={() => refetch()}
        />
      </div>

      {/* Info bar */}
      {data?.meta && (
        <div className="flex items-center gap-4 mb-4 text-xs text-gray-500">
          <span>Periode: {period}</span>
          <span>|</span>
          <span>Total: {data.meta.total} transaksi</span>
          <span>|</span>
          <span>Approval steps: {data.meta.ol}</span>
        </div>
      )}

      {/* Batch toggle */}
      <div className="flex items-center mb-3">
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            className="rounded border-gray-300 text-blue-600"
            checked={showBatch}
            onChange={(e) => setShowBatch(e.target.checked)}
          />
          <span className="text-gray-600">Mode batch (pilih banyak)</span>
        </label>
      </div>

      {/* Table */}
      <GenericTableRenderer
        key={`table-${period}-${showBatch}`}
        columns={columns}
        rows={rows}
        isLoading={isLoading}
        batchMode={showBatch}
        onSelect={handleToggleSelect}
        selectedIds={selectedIds}
        onRowClick={handleRowClick}
        emptyMessage="Tidak ada transaksi di periode ini"
        expandable
        onExpand={handleExpand}
        expandedIds={expandedIds}
        onExpandedChange={setExpandedIds}
        onBatalkan={handleBatalkan}
        canBatalkan={true}
        onApprove={handleApprove}
        ol={data?.meta?.ol ?? 2}
      />
    </div>
  );
}