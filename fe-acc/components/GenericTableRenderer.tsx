'use client';

import { useState, useMemo, useCallback, Fragment } from 'react';
import clsx from 'clsx';
import { toast } from 'react-toastify';

interface Column {
  field: string;
  label: string;
  type: string;
  visible?: boolean;
  width?: string;
}

interface Row {
  [key: string]: unknown;
  MyID?: string;
}

export interface JournalLine {
  Urut: number;
  Devisi: string;
  Perkiraan: string;
  Lawan: string;
  Keterangan: string;
  Debet: number;
  Kredit: number;
  DebetRp: number;
  KreditRp: number;
  TPHC: string;
}

interface OtorisasiInfo {
  level: number;
  done: boolean;
  user: string;
  time: string;
}

export interface ExpandedRowData {
  lines: JournalLine[];
  otorisasi: OtorisasiInfo[];
  IsOtorisasi1?: number;
  IsOtorisasi2?: number;
  IsOtorisasi3?: number;
  IsOtorisasi4?: number;
  IsOtorisasi5?: number;
  OtoUser1?: string;
  OtoUser2?: string;
  OtoUser3?: string;
  OtoUser4?: string;
  OtoUser5?: string;
  TglOto1?: string;
  TglOto2?: string;
  TglOto3?: string;
  TglOto4?: string;
  TglOto5?: string;
}

interface GenericTableRendererProps {
  columns: Column[];
  rows: Row[];
  onSelect?: (myId: string) => void;
  selectedIds?: Set<string>;
  onRowClick?: (row: Row) => void;
  isLoading?: boolean;
  emptyMessage?: string;
  batchMode?: boolean;
  /** Enable expandable rows */
  expandable?: boolean;
  /** Callback to load expansion data for a row */
  onExpand?: (myId: string) => Promise<ExpandedRowData>;
  /** Currently expanded row IDs (controlled externally) */
  expandedIds?: Set<string>;
  /** Called when expanded set changes */
  onExpandedChange?: (ids: Set<string>) => void;
  /** Show Batalkan button in expanded panel */
  onBatalkan?: (myId: string) => void;
  /** Whether Batalkan is allowed (from DBFLMENU.IsBatal) */
  canBatalkan?: boolean;
  /** Called when user clicks approve from expanded panel */
  onApprove?: (myId: string) => void;
  /** Max approval level (OL from DBMENU, default 5) */
  ol?: number;
}

function formatCurrency(value: unknown): string {
  if (value == null || value === '') return '-';
  const num = typeof value === 'number' ? value : parseFloat(String(value));
  if (isNaN(num)) return String(value);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(num);
}

function formatDate(value: unknown): string {
  if (!value) return '-';
  try {
    const d = new Date(String(value));
    return d.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return String(value);
  }
}

function formatDateTimeLocal(value: unknown): string {
  if (!value) return '-';
  try {
    const d = new Date(String(value));
    return d.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }) + ' ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return String(value);
  }
}

function StatusBadge({ value }: { value: unknown }) {
  const isDone = value == 1 || value === true || value === '1';
  return (
    <span
      className={clsx(
        'inline-flex items-center justify-center w-8 h-5 rounded text-xs font-semibold',
        isDone ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-400'
      )}
    >
      {isDone ? '✓' : '○'}
    </span>
  );
}

function formatOtoTime(val: unknown): string {
  if (!val || val === '') return '';
  try {
    const d = new Date(String(val));
    return d.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: '2-digit',
    }) + ' ' + d.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return '';
  }
}

interface ExpandedPanelProps {
  myId: string;
  data: ExpandedRowData;
  onBatalkan?: (myId: string) => void;
  canBatalkan?: boolean;
  onApprove?: (myId: string) => void | Promise<void>;
  ol?: number;
}

function ExpandedPanel({ myId, data, onBatalkan, canBatalkan, onApprove, ol = 5 }: ExpandedPanelProps) {
  const totalLevels = ol; // use OL from DBMENU instead of hardcoded 5
  const levels: { level: number; done: boolean; user: string; time: string }[] = [];

  for (let i = 1; i <= totalLevels; i++) {
    const val = (data as any)[`IsOtorisasi${i}`];
    const done = val == 1 || val === true;
    const user = String((data as any)[`OtoUser${i}`] ?? '');
    const time = formatOtoTime(String((data as any)[`TglOto${i}`] ?? ''));
    levels.push({ level: i, done, user, time });
  }

  const allLevelsDone = levels.every((l) => l.done);
  const nextLevel = levels.find((l) => !l.done)?.level ?? 1;
  const hasAnyApproval = levels.some((l) => l.done);

  return (
    <tr>
      <td colSpan={99} className="px-0 py-0">
        <div className="bg-gray-50 border-y border-gray-200 mx-4 my-2 rounded-lg p-4 space-y-4">
          {/* Journal Lines */}
          {data.lines.length > 0 ? (
            <div>
              <h4 className="text-xs font-semibold text-gray-500 uppercase mb-2 tracking-wider">
                Detail Jurnal
              </h4>
              <div className="overflow-x-auto rounded border border-gray-200">
              <table className="min-w-[600px] w-full text-xs">
                <thead>
                  <tr className="text-gray-500 border-b border-gray-200">
                    <th className="text-left pb-1 pr-4 font-medium w-10">#</th>
                    <th className="text-left pb-1 pr-4 font-medium w-16">Devisi</th>
                    <th className="text-left pb-1 pr-4 font-medium">Perkiraan</th>
                    <th className="text-left pb-1 pr-4 font-medium">Lawan</th>
                    <th className="text-left pb-1 pr-4 font-medium">Keterangan</th>
                    <th className="text-right pb-1 pr-4 font-medium">Debet (Rp)</th>
                    <th className="text-right pb-1 font-medium">Kredit (Rp)</th>
                  </tr>
                </thead>
                <tbody>
                  {data.lines.map((line) => (
                    <tr key={line.Urut} className="border-t border-gray-100 hover:bg-white transition-colors">
                      <td className="py-1.5 pr-4 text-gray-400">{line.Urut}</td>
                      <td className="py-1.5 pr-4">{line.Devisi || '-'}</td>
                      <td className="py-1.5 pr-4">{line.Perkiraan || '-'}</td>
                      <td className="py-1.5 pr-4 text-gray-600">{line.Lawan || '-'}</td>
                      <td className="py-1.5 pr-4 text-gray-500">{line.Keterangan || '-'}</td>
                      <td className="py-1.5 pr-4 text-right">{formatCurrency(line.DebetRp)}</td>
                      <td className="py-1.5 text-right">{formatCurrency(line.KreditRp)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          ) : (
            <p className="text-xs text-gray-400 italic">Tidak ada detail jurnal.</p>
          )}

          {/* Otorisasi Card */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <h4 className="text-xs font-semibold text-gray-500 uppercase mb-2 tracking-wider">
                Status Otorisasi
              </h4>
              <div className="flex items-center gap-2 flex-wrap">
                {levels.map((lvl) => (
                  <div key={lvl.level} className="flex items-center gap-1.5">
                    <span
                      className={clsx(
                        'inline-flex items-center justify-center w-6 h-6 rounded text-xs font-bold',
                        lvl.done
                          ? 'bg-green-100 text-green-700'
                          : lvl.level === 1 || lvl.level === (levels.findIndex(x => !x.done) + 1)
                          ? 'bg-yellow-100 text-yellow-700'
                          : 'bg-gray-100 text-gray-400'
                      )}
                    >
                      {lvl.done ? '✓' : lvl.level}
                    </span>
                    <div className="text-xs">
                      {lvl.done ? (
                        <span className="text-green-700 font-medium">
                          {lvl.user || 'Unknown'}
                          {lvl.time && <span className="text-gray-400 ml-1">({lvl.time})</span>}
                        </span>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {canBatalkan && hasAnyApproval && (
              <button
                onClick={() => onBatalkan?.(myId)}
                className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-medium rounded transition-colors"
              >
                Batalkan Otorisasi
              </button>
            )}
            {onApprove && !allLevelsDone && (
              <button
                onClick={async () => {
                  try {
                    await onApprove?.(myId);
                  } catch (err: unknown) {
                    const msg = err instanceof Error ? err.message : 'Gagal otorisasi';
                    if (msg.includes('Level') && msg.includes('belum diotorisasi')) {
                      toast.warn(msg);
                    } else {
                      toast.error(msg);
                    }
                  }
                }}
                className="px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white text-xs font-medium rounded transition-colors ml-2"
              >
                Otorisasi Level {nextLevel}
              </button>
            )}
          </div>
        </div>
      </td>
    </tr>
  );
}

interface ExpandLoaderProps {
  myId: string;
  onLoad: (myId: string) => Promise<ExpandedRowData>;
  onData: (myId: string, data: ExpandedRowData) => void;
}

function ExpandLoader({ myId, onLoad, onData }: ExpandLoaderProps) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loaded) {
    onLoad(myId)
      .then((data) => {
        onData(myId, data);
        setLoaded(true);
      })
      .catch((e: Error) => {
        setError(e.message || 'Gagal memuat detail');
        setLoaded(true);
      });
  }

  if (error) {
    return (
      <tr>
        <td colSpan={99} className="px-0 py-0">
          <div className="mx-4 my-2 py-3 text-xs text-red-500">
            Gagal memuat detail: {error}
          </div>
        </td>
      </tr>
    );
  }

  return (
    <tr>
      <td colSpan={99} className="px-0 py-0">
        <div className="mx-4 my-2 py-4 flex items-center gap-2 text-xs text-gray-400">
          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600" />
          Memuat detail...
        </div>
      </td>
    </tr>
  );
}

export default function GenericTableRenderer({
  columns,
  rows,
  onSelect,
  selectedIds = new Set(),
  onRowClick,
  isLoading = false,
  emptyMessage = 'Tidak ada data',
  batchMode = false,
  expandable = false,
  onExpand,
  expandedIds = new Set(),
  onExpandedChange,
  onBatalkan,
  canBatalkan = false,
  onApprove,
  ol = 5,
}: GenericTableRendererProps) {
  const visibleColumns = useMemo(
    () => columns.filter((c) => c.visible !== false),
    [columns]
  );

  // Cache for expansion data loaded lazily
  const [expandCache, setExpandCache] = useState<Record<string, ExpandedRowData>>({});

  const handleToggleExpand = useCallback(
    (myId: string) => {
      const next = new Set(expandedIds);
      if (next.has(myId)) {
        next.delete(myId);
      } else {
        next.add(myId);
      }
      onExpandedChange?.(next);
    },
    [expandedIds, onExpandedChange]
  );

  const handleLoadExpand = useCallback(
    (myId: string) => {
      if (!onExpand) return Promise.reject(new Error('No expand handler'));
      return onExpand(myId);
    },
    [onExpand]
  );

  const handleDataLoaded = useCallback(
    (myId: string, data: ExpandedRowData) => {
      setExpandCache((prev) => ({ ...prev, [myId]: data }));
    },
    []
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        <span className="ml-3 text-gray-500">Memuat data...</span>
      </div>
    );
  }

  if (!rows || rows.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-gray-400">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200">
      <div className="min-w-full max-h-screen overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200 text-sm">
        <thead className="bg-gray-50">
          <tr>
            {batchMode && (
              <th className="w-10 px-3 py-3 text-left">
                <span className="sr-only">Select</span>
              </th>
            )}
            {expandable && (
              <th className="w-8 px-2 py-3 text-left">
                <span className="sr-only">Expand</span>
              </th>
            )}
            {visibleColumns.map((col) => (
              <th
                key={col.field}
                className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                style={{ width: col.width }}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {rows.map((row, idx) => {
            const myId = String(row.MyID ?? '');
            const isSelected = selectedIds.has(myId);
            const isExpanded = expandedIds.has(myId);
            const cachedData = expandCache[myId];
            const needsLoading = isExpanded && !cachedData && !expandCache[myId + '_loading'];

            return (
              <Fragment key={myId || idx}>
                <tr
                  className={clsx(
                    'hover:bg-blue-50 transition-colors',
                    isSelected && 'bg-blue-50',
                    isExpanded && 'bg-blue-50'
                  )}
                >
                  {batchMode && (
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        checked={isSelected}
                        onChange={(e) => {
                          e.stopPropagation();
                          onSelect?.(myId);
                        }}
                      />
                    </td>
                  )}
                  {expandable && (
                    <td className="px-2 py-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleExpand(myId);
                        }}
                        className="text-gray-400 hover:text-gray-700 transition-colors p-1 rounded hover:bg-gray-100"
                        title={isExpanded ? 'Sembunyikan detail' : 'Lihat detail'}
                      >
                        <span className="text-sm select-none">
                          {isExpanded ? '▼' : '▶'}
                        </span>
                      </button>
                    </td>
                  )}
                  {visibleColumns.map((col) => {
                    const val = row[col.field];

                    let cellContent: React.ReactNode;
                    switch (col.type) {
                      case 'currency':
                        cellContent = formatCurrency(val);
                        break;
                      case 'date':
                        cellContent = formatDate(val);
                        break;
                      case 'status':
                        cellContent = <StatusBadge value={val} />;
                        break;
                      default:
                        cellContent = val != null ? String(val) : '-';
                    }

                    return (
                      <td
                        key={col.field}
                        className={clsx(
                          'px-3 py-2 whitespace-nowrap',
                          col.type === 'currency' && 'text-right',
                          onRowClick && 'cursor-pointer'
                        )}
                        onClick={col.field === visibleColumns[0].field ? () => onRowClick?.(row) : undefined}
                      >
                        {cellContent}
                      </td>
                    );
                  })}
                </tr>

                {isExpanded && (
                  needsLoading ? (
                    <ExpandLoader
                      myId={myId}
                      onLoad={handleLoadExpand}
                      onData={handleDataLoaded}
                    />
                  ) : cachedData ? (
                    <ExpandedPanel
                      myId={myId}
                      data={{ ...cachedData, ...row } as ExpandedRowData}
                      onBatalkan={onBatalkan}
                      canBatalkan={canBatalkan}
                      onApprove={onApprove}
                      ol={ol}
                    />
                  ) : null
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      </div>
    </div>
  );
}

// Helper: toggle a single ID in/out of a Set
export function toggleId(current: Set<string>, id: string): Set<string> {
  const next = new Set(current);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  return next;
}