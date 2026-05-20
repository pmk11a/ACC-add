'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useTransDetail, useApproveTrans, useCancelTrans, useUpdateTrans, useUpdateTransLine } from '@/hooks/useTrans';
import { toast } from 'react-toastify';

const KODE_MENU = '02001';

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
    return new Date(String(value)).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return String(value);
  }
}

function formatDateInput(value: unknown): string {
  if (!value) return '';
  try {
    return new Date(String(value)).toISOString().split('T')[0];
  } catch {
    return '';
  }
}

function SectionCard({ title, children, actions }: { title: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden mb-4">
      <div className="bg-gray-50 px-4 py-2 border-b border-gray-200 flex items-center justify-between">
        <h3 className="font-semibold text-gray-700 text-sm">{title}</h3>
        {actions && <div className="flex gap-2">{actions}</div>}
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

interface FieldRowProps {
  label: string;
  value: unknown;
  editing?: boolean;
  onChange?: (value: string) => void;
  type?: 'text' | 'date' | 'readonly';
}

function FieldRow({ label, value, editing = false, onChange, type = 'readonly' }: FieldRowProps) {
  return (
    <div className="flex gap-4 py-1 items-center">
      <span className="w-40 text-gray-500 text-sm shrink-0">{label}</span>
      {editing && (type === 'text' || type === 'date') ? (
        <input
          type={type === 'date' ? 'date' : 'text'}
          value={type === 'date' ? formatDateInput(value) : String(value ?? '')}
          onChange={(e) => onChange?.(e.target.value)}
          className="border border-blue-300 rounded px-2 py-1 text-sm text-gray-900 w-64 focus:outline-none focus:ring-2 focus:ring-blue-200"
        />
      ) : (
        <span className="text-gray-900 text-sm font-medium">
          {value != null && value !== '' ? String(value) : <span className="text-gray-300">-</span>}
        </span>
      )}
    </div>
  );
}

function ApprovalStatus({ row }: { row: Record<string, unknown> }) {
  const steps = [];
  for (let i = 1; i <= 5; i++) {
    const done = row[`IsOtorisasi${i}`] === 1 || row[`IsOtorisasi${i}`] === true;
    const user = row[`OtoUser${i}`] as string;
    const tgl = row[`TglOto${i}`] as string;
    steps.push({ step: i, done, user, tgl });
  }

  return (
    <div className="flex items-center gap-3">
      {steps.map(
        ({ step, done, user, tgl }) =>
          (done || user) && (
            <div key={step} className="flex flex-col items-center">
              <span
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                  done ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-400'
                }`}
              >
                {done ? '✓' : step}
              </span>
              <span className="text-xs text-gray-500 mt-1">
                {done && user ? user : '-'}
              </span>
              <span className="text-xs text-gray-400">
                {tgl ? formatDate(tgl) : '-'}
              </span>
            </div>
          )
      )}
    </div>
  );
}

interface DetailLineData {
  Urut: number;
  Devisi: string;
  Perkiraan: string;
  Lawan: string;
  Keterangan: string;
  Debet: number;
  Kredit: number;
  DebetRp: number;
  KreditRp: number;
}

interface EditableLineProps {
  line: DetailLineData;
  isEditing: boolean;
  editData: Partial<DetailLineData>;
  onEditChange: (field: keyof DetailLineData, value: string | number) => void;
  onSave: () => void;
  onCancel: () => void;
}

function LineRowView({ line, onEdit }: { line: DetailLineData; onEdit: () => void }) {
  return (
    <tr className="hover:bg-blue-50">
      <td className="px-3 py-2 text-gray-400">{line.Urut}</td>
      <td className="px-3 py-2 text-sm">{String(line.Perkiraan ?? '')}</td>
      <td className="px-3 py-2 text-sm">{String(line.Lawan ?? '')}</td>
      <td className="px-3 py-2 text-sm">{String(line.Devisi ?? '')}</td>
      <td className="px-3 py-2 text-right text-sm">{formatCurrency(line.Debet)}</td>
      <td className="px-3 py-2 text-right text-sm">{formatCurrency(line.Kredit)}</td>
      <td className="px-3 py-2 text-gray-500 text-xs">{String(line.Keterangan ?? '')}</td>
      <td className="px-3 py-2">
        <button
          onClick={onEdit}
          className="text-xs text-blue-600 hover:text-blue-800 border border-blue-200 px-2 py-1 rounded"
        >
          Edit
        </button>
      </td>
    </tr>
  );
}

function LineRowEdit({
  line,
  editData,
  onEditChange,
  onSave,
  onCancel,
}: {
  line: DetailLineData;
  editData: Partial<DetailLineData>;
  onEditChange: (field: keyof DetailLineData, value: string | number) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  return (
    <tr className="bg-blue-50 border-t-2 border-blue-300">
      <td className="px-3 py-2 text-gray-400">{line.Urut}</td>
      <td className="px-2 py-2">
        <input
          type="text"
          value={editData.Perkiraan ?? ''}
          onChange={(e) => onEditChange('Perkiraan', e.target.value)}
          className="border border-blue-300 rounded px-2 py-1 text-xs w-28 focus:outline-none focus:ring-1 focus:ring-blue-400"
        />
      </td>
      <td className="px-2 py-2">
        <input
          type="text"
          value={editData.Lawan ?? ''}
          onChange={(e) => onEditChange('Lawan', e.target.value)}
          className="border border-blue-300 rounded px-2 py-1 text-xs w-24 focus:outline-none focus:ring-1 focus:ring-blue-400"
        />
      </td>
      <td className="px-2 py-2">
        <input
          type="text"
          value={editData.Devisi ?? ''}
          onChange={(e) => onEditChange('Devisi', e.target.value)}
          className="border border-blue-300 rounded px-2 py-1 text-xs w-16 focus:outline-none focus:ring-1 focus:ring-blue-400"
        />
      </td>
      <td className="px-2 py-2">
        <input
          type="number"
          value={editData.Debet ?? 0}
          onChange={(e) => onEditChange('Debet', Number(e.target.value))}
          className="border border-blue-300 rounded px-2 py-1 text-xs w-28 text-right focus:outline-none focus:ring-1 focus:ring-blue-400"
        />
      </td>
      <td className="px-2 py-2">
        <input
          type="number"
          value={editData.Kredit ?? 0}
          onChange={(e) => onEditChange('Kredit', Number(e.target.value))}
          className="border border-blue-300 rounded px-2 py-1 text-xs w-28 text-right focus:outline-none focus:ring-1 focus:ring-blue-400"
        />
      </td>
      <td className="px-2 py-2">
        <input
          type="text"
          value={editData.Keterangan ?? ''}
          onChange={(e) => onEditChange('Keterangan', e.target.value)}
          className="border border-blue-300 rounded px-2 py-1 text-xs w-32 focus:outline-none focus:ring-1 focus:ring-blue-400"
        />
      </td>
      <td className="px-2 py-2 flex gap-1">
        <button
          onClick={onSave}
          className="text-xs bg-green-600 text-white px-2 py-1 rounded hover:bg-green-700"
        >
          Simpan
        </button>
        <button
          onClick={onCancel}
          className="text-xs bg-gray-400 text-white px-2 py-1 rounded hover:bg-gray-500"
        >
          Batal
        </button>
      </td>
    </tr>
  );
}

interface NewLineFormProps {
  onAdd: (data: Partial<DetailLineData>) => void;
  onCancel: () => void;
}

function NewLineForm({ onAdd, onCancel }: NewLineFormProps) {
  const [formData, setFormData] = useState<Partial<DetailLineData>>({
    Perkiraan: '',
    Lawan: '',
    Devisi: '',
    Debet: 0,
    Kredit: 0,
    Keterangan: '',
  });

  const handleChange = (field: keyof DetailLineData, value: string | number) => {
    setFormData((p) => ({ ...p, [field]: value }));
  };

  return (
    <tr className="bg-green-50 border-t-2 border-green-300">
      <td className="px-3 py-2 text-gray-400 font-bold">new</td>
      <td className="px-2 py-2">
        <input
          type="text"
          placeholder="Perkiraan"
          value={formData.Perkiraan ?? ''}
          onChange={(e) => handleChange('Perkiraan', e.target.value)}
          className="border border-green-300 rounded px-2 py-1 text-xs w-28 focus:outline-none focus:ring-1 focus:ring-green-400"
        />
      </td>
      <td className="px-2 py-2">
        <input
          type="text"
          placeholder="Lawan"
          value={formData.Lawan ?? ''}
          onChange={(e) => handleChange('Lawan', e.target.value)}
          className="border border-green-300 rounded px-2 py-1 text-xs w-24 focus:outline-none focus:ring-1 focus:ring-green-400"
        />
      </td>
      <td className="px-2 py-2">
        <input
          type="text"
          placeholder="Devisi"
          value={formData.Devisi ?? ''}
          onChange={(e) => handleChange('Devisi', e.target.value)}
          className="border border-green-300 rounded px-2 py-1 text-xs w-16 focus:outline-none focus:ring-1 focus:ring-green-400"
        />
      </td>
      <td className="px-2 py-2">
        <input
          type="number"
          placeholder="0"
          value={formData.Debet ?? 0}
          onChange={(e) => handleChange('Debet', parseFloat(e.target.value) || 0)}
          className="border border-green-300 rounded px-2 py-1 text-xs w-28 text-right focus:outline-none focus:ring-1 focus:ring-green-400"
        />
      </td>
      <td className="px-2 py-2">
        <input
          type="number"
          placeholder="0"
          value={formData.Kredit ?? 0}
          onChange={(e) => handleChange('Kredit', parseFloat(e.target.value) || 0)}
          className="border border-green-300 rounded px-2 py-1 text-xs w-28 text-right focus:outline-none focus:ring-1 focus:ring-green-400"
        />
      </td>
      <td className="px-2 py-2">
        <input
          type="text"
          placeholder="Keterangan"
          value={formData.Keterangan ?? ''}
          onChange={(e) => handleChange('Keterangan', e.target.value)}
          className="border border-green-300 rounded px-2 py-1 text-xs w-32 focus:outline-none focus:ring-1 focus:ring-green-400"
        />
      </td>
      <td className="px-2 py-2 flex gap-1">
        <button
          onClick={() => onAdd(formData)}
          className="text-xs bg-green-600 text-white px-2 py-1 rounded hover:bg-green-700"
        >
          Tambah
        </button>
        <button
          onClick={onCancel}
          className="text-xs bg-gray-400 text-white px-2 py-1 rounded hover:bg-gray-500"
        >
          Batal
        </button>
      </td>
    </tr>
  );
}

interface DetailLinesTableProps {
  details: Array<Record<string, unknown>>;
  isEditable: boolean;
  myId: string;
  onRefresh: () => void;
}

function DetailLinesTable({ details, isEditable, myId, onRefresh }: DetailLinesTableProps) {
  const updateLine = useUpdateTransLine();
  const [editingUrut, setEditingUrut] = useState<string | null>(null);
  const [editData, setEditData] = useState<Partial<DetailLineData>>({});

  // Use refs to always get current values in callbacks
  const editingUrutRef = useRef(editingUrut);
  const editDataRef = useRef(editData);

  useEffect(() => {
    editingUrutRef.current = editingUrut;
    editDataRef.current = editData;
  });

  const startEdit = useCallback((line: DetailLineData) => {
    const urutVal = line.Urut;
    const newEditData = {
      Perkiraan: String(line.Perkiraan ?? ''),
      Lawan: String(line.Lawan ?? ''),
      Devisi: String(line.Devisi ?? ''),
      Keterangan: String(line.Keterangan ?? ''),
      Debet: Number(line.Debet) || 0,
      Kredit: Number(line.Kredit) || 0,
    };
    // Use String to ensure consistent type comparison
    const urutStr = String(urutVal);
    setEditingUrut(urutStr);
    setEditData(newEditData);
    editingUrutRef.current = urutStr;
    editDataRef.current = newEditData;
  }, []);

  const cancelEdit = useCallback(() => {
    setEditingUrut(null);
    setEditData({});
    editingUrutRef.current = null;
    editDataRef.current = {};
  }, []);

  const handleSaveLine = useCallback(async () => {
    const curUrut = editingUrutRef.current;
    const curData = editDataRef.current;
    if (curUrut === null) {
      alert('editingUrut is null, cannot save');
      return;
    }
    try {
      const result = await updateLine.mutateAsync({
        kodeMenu: KODE_MENU,
        myId,
        urut: Number(curUrut),
        choice: 'U',
        fields: {
          Perkiraan: curData.Perkiraan ?? '',
          Lawan: curData.Lawan ?? '',
          Devisi: curData.Devisi ?? '',
          Debet: curData.Debet ?? 0,
          Kredit: curData.Kredit ?? 0,
          Keterangan: curData.Keterangan ?? '',
        },
      });
      if (result.success) {
        toast.success(`Baris #${curUrut} berhasil diupdate`);
        cancelEdit();
        onRefresh();
      } else {
        toast.error(result.message || 'Gagal update baris');
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Gagal update baris');
    }
  }, [myId, updateLine, cancelEdit, onRefresh]);

  const handleEditChange = useCallback((field: string, value: string | number) => {
    const newData = { ...editDataRef.current, [field]: value };
    setEditData(newData);
    editDataRef.current = newData;
  }, []);
  const handleAddLine = async (data: Partial<DetailLineData>) => {};

  if (!details || details.length === 0) {
    return (
      <div>
        <p className="text-gray-400 text-sm">Tidak ada detail jurnal</p>
      </div>
    );
  }

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-3 py-2 text-left text-xs text-gray-500 w-8">#</th>
              <th className="px-3 py-2 text-left text-xs text-gray-500">Perkiraan</th>
              <th className="px-3 py-2 text-left text-xs text-gray-500">Lawan</th>
              <th className="px-3 py-2 text-left text-xs text-gray-500 w-16">Devisi</th>
              <th className="px-3 py-2 text-right text-xs text-gray-500">Debet</th>
              <th className="px-3 py-2 text-right text-xs text-gray-500">Kredit</th>
              <th className="px-3 py-2 text-left text-xs text-gray-500">Keterangan</th>
              {isEditable && <th className="px-3 py-2 text-left text-xs text-gray-500 w-32">Aksi</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {details.map((d, idx) => {
              const line = d as unknown as DetailLineData;
              const urut = Number(d.Urut) || idx + 1;
              // Compare as string for consistency
              const isEditing = String(editingUrut) === String(urut);

              const perkiraan = isEditing ? String(editData.Perkiraan ?? '') : String(line.Perkiraan ?? '');
              const lawan = isEditing ? String(editData.Lawan ?? '') : String(line.Lawan ?? '');
              const devisi = isEditing ? String(editData.Devisi ?? '') : String(line.Devisi ?? '');
              const debet = isEditing ? (editData.Debet ?? 0) : (line.Debet ?? 0);
              const kredit = isEditing ? (editData.Kredit ?? 0) : (line.Kredit ?? 0);
              const keterangan = isEditing ? String(editData.Keterangan ?? '') : String(line.Keterangan ?? '');

              return (
                <tr key={urut} className={isEditing ? 'bg-blue-50' : ''}>
                  <td className="px-3 py-2 text-gray-400 text-xs">{urut}</td>
                  <td className="px-3 py-2">
                    {isEditable && isEditing ? (
                      <input
                        type="text"
                        defaultValue={perkiraan}
                        onChange={(e) => {
                          const newData = { ...editDataRef.current, Perkiraan: e.target.value };
                          setEditData(newData);
                          editDataRef.current = newData;
                        }}
                        className="border border-blue-300 rounded px-2 py-1 text-xs w-full"
                      />
                    ) : (
                      <span className="text-sm">{perkiraan}</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {isEditable && isEditing ? (
                      <input
                        type="text"
                        defaultValue={lawan}
                        onChange={(e) => {
                          const newData = { ...editDataRef.current, Lawan: e.target.value };
                          setEditData(newData);
                          editDataRef.current = newData;
                        }}
                        className="border border-blue-300 rounded px-2 py-1 text-xs w-full"
                      />
                    ) : (
                      <span className="text-sm">{lawan}</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {isEditable && isEditing ? (
                      <input
                        type="text"
                        defaultValue={devisi}
                        onChange={(e) => {
                          const newData = { ...editDataRef.current, Devisi: e.target.value };
                          setEditData(newData);
                          editDataRef.current = newData;
                        }}
                        className="border border-blue-300 rounded px-2 py-1 text-xs w-full"
                      />
                    ) : (
                      <span className="text-sm">{devisi}</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {isEditable && isEditing ? (
                      <input
                        type="number"
                        defaultValue={debet}
                        onChange={(e) => {
                          const newData = { ...editDataRef.current, Debet: Number(e.target.value) };
                          setEditData(newData);
                          editDataRef.current = newData;
                        }}
                        className="border border-blue-300 rounded px-2 py-1 text-xs w-full text-right"
                      />
                    ) : (
                      <span className="text-sm text-right block">{formatCurrency(debet)}</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {isEditable && isEditing ? (
                      <input
                        type="number"
                        defaultValue={kredit}
                        onChange={(e) => {
                          const newData = { ...editDataRef.current, Kredit: Number(e.target.value) };
                          setEditData(newData);
                          editDataRef.current = newData;
                        }}
                        className="border border-blue-300 rounded px-2 py-1 text-xs w-full text-right"
                      />
                    ) : (
                      <span className="text-sm text-right block">{formatCurrency(kredit)}</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {isEditable && isEditing ? (
                      <input
                        type="text"
                        defaultValue={keterangan}
                        onChange={(e) => {
                          const newData = { ...editDataRef.current, Keterangan: e.target.value };
                          setEditData(newData);
                          editDataRef.current = newData;
                        }}
                        className="border border-blue-300 rounded px-2 py-1 text-xs w-full"
                      />
                    ) : (
                      <span className="text-xs text-gray-500">{keterangan}</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {isEditable && isEditing ? (
                      <div className="flex gap-1">
                        <button
                          onClick={handleSaveLine}
                          className="text-xs bg-green-600 text-white px-2 py-1 rounded hover:bg-green-700"
                        >
                          Simpan
                        </button>
                        <button
                          onClick={cancelEdit}
                          className="text-xs bg-gray-400 text-white px-2 py-1 rounded hover:bg-gray-500"
                        >
                          Batal
                        </button>
                      </div>
                    ) : isEditable ? (
                      <button
                        onClick={() => startEdit(line)}
                        className="text-xs text-blue-600 hover:text-blue-800 border border-blue-200 px-2 py-1 rounded"
                      >
                        Edit
                      </button>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {isEditable && editingUrut === null && (
        <div className="mt-2 text-xs text-gray-400">
          Klik Edit untuk mengubah baris
        </div>
      )}
    </div>
  );
}

function AktivaTable({ aktiva }: { aktiva: Array<Record<string, unknown>> }) {
  if (!aktiva || aktiva.length === 0) {
    return <p className="text-gray-400 text-sm">Tidak ada data aktiva</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-sm">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-3 py-2 text-left text-xs text-gray-500">Perkiraan</th>
            <th className="px-3 py-2 text-left text-xs text-gray-500">NoBelakang</th>
            <th className="px-3 py-2 text-left text-xs text-gray-500">Kelompok</th>
            <th className="px-3 py-2 text-right text-xs text-gray-500">Kuantum</th>
            <th className="px-3 py-2 text-right text-xs text-gray-500">Susut (%)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {aktiva.map((a, idx) => (
            <tr key={idx}>
              <td className="px-3 py-2">{String(a.Perkiraan ?? '')}</td>
              <td className="px-3 py-2">{String(a.NoBelakang ?? '')}</td>
              <td className="px-3 py-2">{String(a.Kelompok ?? '')}</td>
              <td className="px-3 py-2 text-right">{formatCurrency(a.Quantity)}</td>
              <td className="px-3 py-2 text-right">{formatCurrency(a.Persen)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function HutPiutTable({ hutPiut }: { hutPiut: Array<Record<string, unknown>> }) {
  if (!hutPiut || hutPiut.length === 0) {
    return <p className="text-gray-400 text-sm">Tidak ada data hutang/piutang</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-sm">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-3 py-2 text-left text-xs text-gray-500">NoFaktur</th>
            <th className="px-3 py-2 text-left text-xs text-gray-500">Tanggal</th>
            <th className="px-3 py-2 text-left text-xs text-gray-500">KodeCustSupp</th>
            <th className="px-3 py-2 text-right text-xs text-gray-500">Debet</th>
            <th className="px-3 py-2 text-right text-xs text-gray-500">Kredit</th>
            <th className="px-3 py-2 text-right text-xs text-gray-500">Saldo</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {hutPiut.map((h, idx) => (
            <tr key={idx}>
              <td className="px-3 py-2">{String(h.NoFaktur ?? '')}</td>
              <td className="px-3 py-2">{formatDate(h.Tanggal)}</td>
              <td className="px-3 py-2">{String(h.KodeCustSupp ?? '')}</td>
              <td className="px-3 py-2 text-right">{formatCurrency(h.Debet)}</td>
              <td className="px-3 py-2 text-right">{formatCurrency(h.Kredit)}</td>
              <td className="px-3 py-2 text-right">{formatCurrency(h.Saldo)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function KasBankDetailPage() {
  const router = useRouter();
  const params = useParams();
  const myId = decodeURIComponent(String(params.myId ?? ''));

  const { data, isLoading, error, refetch } = useTransDetail(KODE_MENU, myId);
  const approve = useApproveTrans();
  const cancel = useCancelTrans();
  const updateTrans = useUpdateTrans();

  const [isEditing, setIsEditing] = useState(false);
  const [editedNote, setEditedNote] = useState('');
  const [editedTanggal, setEditedTanggal] = useState('');

  const handleEdit = () => {
    if (!data?.row) return;
    setEditedNote(String(data.row.Note ?? ''));
    setEditedTanggal(formatDateInput(data.row.Tanggal));
    setIsEditing(true);
  };

  const handleBatalEdit = () => {
    setIsEditing(false);
    setEditedNote('');
    setEditedTanggal('');
  };

  const handleSimpan = async () => {
    if (!myId || !data?.row) return;

    const fields: Record<string, unknown> = {};
    const origNote = String(data.row.Note ?? '');
    const origTanggal = formatDateInput(data.row.Tanggal);

    if (editedNote !== origNote) {
      fields.note = editedNote;
    }
    if (editedTanggal !== origTanggal) {
      fields.tanggal = editedTanggal;
    }

    if (Object.keys(fields).length === 0) {
      toast.warn('Tidak ada perubahan untuk disimpan');
      handleBatalEdit();
      return;
    }

    const result = await updateTrans.mutateAsync({ kodeMenu: KODE_MENU, myId, fields });

    if (result.success) {
      toast.success('Transaksi berhasil disimpan');
      handleBatalEdit();
      refetch();
    } else {
      toast.error(result.message || 'Gagal menyimpan transaksi');
    }
  };

  const handleApprove = async () => {
    if (!myId) return;
    const result = await approve.mutateAsync({ kodeMenu: KODE_MENU, myId });
    if (result.success) {
      toast.success(result.message);
      refetch();
    } else {
      toast.error(result.message);
    }
  };

  const handleCancel = async () => {
    if (!myId) return;
    if (!confirm('Batalkan otorisasi transaksi ini?')) return;
    const result = await cancel.mutateAsync({ kodeMenu: KODE_MENU, myId });
    if (result.success) {
      toast.success(result.message);
      refetch();
    } else {
      toast.error(result.message);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (error || !data?.success) {
    return (
      <div className="p-6 text-red-600">
        {error?.message || data?.message || 'Gagal memuat detail transaksi'}
      </div>
    );
  }

  const { row, details, aktiva, hutPiut } = data;

  // Delphi ToolButton2Click: if jmloto > 0 → locked for edit
  const approvedLevels = [1, 2, 3, 4, 5].filter(
    (i) => row[`IsOtorisasi${i}`] == 1 || row[`IsOtorisasi${i}`] === true
  ).length;
  const isLocked = approvedLevels > 0;

  // Display values (editing overrides row values)
  const displayNote = isEditing ? editedNote : String(row.Note ?? '');
  const displayTanggal = isEditing ? editedTanggal : formatDateInput(row.Tanggal);

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Detail Kas &amp; Bank</h1>
          <p className="text-gray-500 text-sm">
            {String(row?.NoBukti ?? '-')} — {formatDate(row?.Tanggal)}
          </p>
        </div>
        <div className="flex gap-2">
          {isLocked && (
            <span className="text-xs text-amber-600 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded">
              Sudah diotorisasi — tidak bisa diedit
            </span>
          )}

          {isEditing ? (
            <>
              <button
                onClick={handleSimpan}
                disabled={updateTrans.isPending}
                className="bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white px-4 py-1.5 rounded text-sm font-medium"
              >
                {updateTrans.isPending ? 'Menyimpan...' : 'Simpan'}
              </button>
              <button
                onClick={handleBatalEdit}
                disabled={updateTrans.isPending}
                className="border border-gray-300 hover:bg-gray-50 disabled:opacity-50 px-4 py-1.5 rounded text-sm"
              >
                Batal
              </button>
            </>
          ) : isLocked ? (
            <button
              onClick={handleCancel}
              disabled={cancel.isPending}
              className="border border-red-300 hover:bg-red-50 disabled:opacity-50 text-red-600 px-4 py-1.5 rounded text-sm font-medium"
            >
              {cancel.isPending ? 'Memproses...' : 'Batal Otorisasi'}
            </button>
          ) : (
            <>
              <button
                onClick={handleEdit}
                className="border border-blue-300 hover:bg-blue-50 text-blue-600 px-4 py-1.5 rounded text-sm font-medium"
              >
                Edit Header
              </button>
              <button
                onClick={handleApprove}
                disabled={approve.isPending}
                className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-1.5 rounded text-sm font-medium"
              >
                {approve.isPending ? 'Memproses...' : 'Otorisasi'}
              </button>
            </>
          )}

          <button
            onClick={() => router.back()}
            className="border border-gray-300 hover:bg-gray-50 px-4 py-1.5 rounded text-sm"
          >
            Kembali
          </button>
        </div>
      </div>

      {/* Header info */}
      <SectionCard title="Informasi Transaksi">
        <div className="grid grid-cols-2 gap-x-8">
          <div>
            <FieldRow label="No. Bukti" value={row.NoBukti} />
            <FieldRow
              label="Tanggal"
              value={displayTanggal}
              editing={isEditing}
              type="date"
              onChange={setEditedTanggal}
            />
            <FieldRow label="Devisi" value={row.Devisi} />
            <FieldRow label="Perkiraan" value={row.Perkiraan} />
          </div>
          <div>
            <FieldRow
              label="Note"
              value={displayNote}
              editing={isEditing}
              type="text"
              onChange={setEditedNote}
            />
            <FieldRow label="Total (Rp)" value={row.TotalRp} />
            <FieldRow label="No. Jurnal" value={row.NoJurnal} />
            <FieldRow label="Tgl. Jurnal" value={formatDate(row.TglJurnal)} />
          </div>
        </div>
      </SectionCard>

      {/* Approval status */}
      <SectionCard title="Status Otorisasi">
        <ApprovalStatus row={row} />
      </SectionCard>

      {/* Detail lines */}
      <SectionCard
        title={`Detail Jurnal (${details?.length ?? 0} baris)`}
        actions={
          !isLocked && (
            <span className="text-xs text-green-600 font-medium">Klik Edit per baris untuk mengubah</span>
          )
        }
      >
        <DetailLinesTable
          details={details}
          isEditable={!isLocked}
          myId={myId}
          onRefresh={refetch}
        />
      </SectionCard>

      {/* Aktiva */}
      {aktiva && aktiva.length > 0 && (
        <SectionCard title={`Aktiva (${aktiva.length} item)`}>
          <AktivaTable aktiva={aktiva} />
        </SectionCard>
      )}

      {/* HutPiut */}
      {hutPiut && hutPiut.length > 0 && (
        <SectionCard title={`Hutang / Piutang (${hutPiut.length} item)`}>
          <HutPiutTable hutPiut={hutPiut} />
        </SectionCard>
      )}
    </div>
  );
}