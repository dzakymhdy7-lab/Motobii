import { useRef, useState, type FormEvent } from 'react';
import { Camera, Image as ImageIcon, Package, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { getReceiptSignedUrl } from '../lib/api';
import {
  DEFAULT_SERVICE_ITEMS,
  formatDateId,
  formatRupiah,
  getTodayLocalDate,
} from '../lib/business';
import type { ServiceItemId, Sparepart } from '../types';

interface SparepartsSectionProps {
  spareparts: Sparepart[];
  onSave: (input: {
    id?: string;
    service_item_id: ServiceItemId | null;
    item_name: string;
    replaced_at: string;
    cost: number;
    shop_name: string;
    notes: string;
    receiptFile?: File | null;
    removeExistingReceipt?: boolean;
    existingReceiptPath?: string | null;
  }) => Promise<void>;
  onDelete: (sparepart: Sparepart) => Promise<void>;
}

export function SparepartsSection({
  spareparts,
  onSave,
  onDelete,
}: SparepartsSectionProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [serviceItemId, setServiceItemId] = useState<ServiceItemId | 'custom'>('oli');
  const [itemName, setItemName] = useState('Oli');
  const [replacedAt, setReplacedAt] = useState(getTodayLocalDate());
  const [cost, setCost] = useState('');
  const [shopName, setShopName] = useState('');
  const [notes, setNotes] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [existingReceiptPath, setExistingReceiptPath] = useState<string | null>(null);
  const [removeExistingReceipt, setRemoveExistingReceipt] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [viewerTitle, setViewerTitle] = useState('');
  const [viewerLoading, setViewerLoading] = useState(false);

  function handleSelectServiceLink(val: string) {
    if (val === 'custom') {
      setServiceItemId('custom');
      if (DEFAULT_SERVICE_ITEMS.some((s) => s.name === itemName)) {
        setItemName('');
      }
      return;
    }
    const typed = val as ServiceItemId;
    setServiceItemId(typed);
    const found = DEFAULT_SERVICE_ITEMS.find((s) => s.id === typed);
    if (found) {
      setItemName(found.name);
    }
  }

  function resetForm() {
    setEditingId(null);
    setServiceItemId('oli');
    setItemName('Oli');
    setReplacedAt(getTodayLocalDate());
    setCost('');
    setShopName('');
    setNotes('');
    setReceiptFile(null);
    setExistingReceiptPath(null);
    setRemoveExistingReceipt(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function startEdit(sp: Sparepart) {
    setEditingId(sp.id);
    setServiceItemId(sp.service_item_id ?? 'custom');
    setItemName(sp.item_name);
    setReplacedAt(sp.replaced_at);
    setCost(String(sp.cost));
    setShopName(sp.shop_name);
    setNotes(sp.notes);
    setReceiptFile(null);
    setExistingReceiptPath(sp.receipt_path);
    setRemoveExistingReceipt(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!itemName.trim() || !replacedAt) return;
    const numericCost = Number(cost.replace(/[^\d]/g, '')) || 0;

    setSubmitting(true);
    try {
      await onSave({
        id: editingId ?? undefined,
        service_item_id: serviceItemId === 'custom' ? null : serviceItemId,
        item_name: itemName,
        replaced_at: replacedAt,
        cost: numericCost,
        shop_name: shopName,
        notes,
        receiptFile,
        removeExistingReceipt,
        existingReceiptPath,
      });
      resetForm();
    } finally {
      setSubmitting(false);
    }
  }

  async function openReceiptViewer(sp: Sparepart) {
    if (!sp.receipt_path) return;
    setViewerLoading(true);
    setViewerTitle(`${sp.item_name} (${formatDateId(sp.replaced_at)})`);
    try {
      const signed = await getReceiptSignedUrl(sp.receipt_path);
      setViewerUrl(signed);
    } finally {
      setViewerLoading(false);
    }
  }

  return (
    <section className="metal-plate overflow-hidden">
      <div className="px-4 py-3 border-b border-[#2A2825] bg-[#171614] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-heading text-base font-bold text-[#EAE6DF]">
            RIWAYAT SPAREPART // ARSIP PENGGANTIAN
          </h2>
          <p className="text-xs text-[#8A857E] mt-0.5">
            Tanggal ganti memperbarui jadwal servis hanya jika lebih baru. Biaya sparepart tidak otomatis masuk ke Pengeluaran.
          </p>
        </div>
        <span className="font-mono-tabular text-[11px] px-2 py-0.5 rounded-[3px] bg-[#0E0E0D] border border-[#33302D] text-[#8A857E]">
          [{spareparts.length} LOG]
        </span>
      </div>

      {/* Form Input Sparepart */}
      <form onSubmit={handleSubmit} className="p-4 border-b border-[#2A2825] bg-[#161513] space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-heading text-xs font-bold text-[#E07A2E]">
            {editingId ? '[EDIT SPAREPART]' : '[CATAT GANTI SPAREPART]'}
          </span>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="font-mono-tabular text-xs text-[#8A857E] hover:text-[#EAE6DF] flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" strokeWidth={2} /> Batal edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block font-heading text-[11px] font-bold text-[#8A857E] mb-1">
              KOMPONEN SERVIS TERKAIT
            </label>
            <select
              value={serviceItemId}
              onChange={(e) => handleSelectServiceLink(e.target.value)}
              className="sump-input w-full h-11 px-3 text-sm"
            >
              {DEFAULT_SERVICE_ITEMS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} (Sinkron Jadwal Servis)
                </option>
              ))}
              <option value="custom">Lainnya / Sparepart Non-Jadwal</option>
            </select>
          </div>

          <div>
            <label className="block font-heading text-[11px] font-bold text-[#8A857E] mb-1">
              NAMA ITEM SPAREPART
            </label>
            <input
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Mis. Oli Motul 5100 / Busi"
              className="sump-input w-full h-11 px-3 text-sm"
              required
            />
          </div>

          <div>
            <label className="block font-heading text-[11px] font-bold text-[#8A857E] mb-1">
              TANGGAL GANTI
            </label>
            <input
              type="date"
              value={replacedAt}
              onChange={(e) => setReplacedAt(e.target.value)}
              className="sump-input w-full h-11 px-3 font-mono-tabular text-sm"
              required
            />
          </div>

          <div>
            <label className="block font-heading text-[11px] font-bold text-[#8A857E] mb-1">
              BIAYA PER SPAREPART (RP)
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              step="100"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              placeholder="0"
              className="sump-input w-full h-11 px-3 font-mono-tabular text-sm"
            />
          </div>

          <div>
            <label className="block font-heading text-[11px] font-bold text-[#8A857E] mb-1">
              NAMA BENGKEL / TOKO
            </label>
            <input
              type="text"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder="Mis. Bengkel Jaya Motor"
              className="sump-input w-full h-11 px-3 text-sm"
            />
          </div>

          <div>
            <label className="block font-heading text-[11px] font-bold text-[#8A857E] mb-1">
              CATATAN
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Mis. Ukuran 10W-40 / garansi 6 bln"
              className="sump-input w-full h-11 px-3 text-sm"
            />
          </div>
        </div>

        {/* Upload Foto Nota */}
        <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setReceiptFile(file);
                if (file) setRemoveExistingReceipt(false);
              }}
              className="hidden"
              id="receipt-upload"
            />
            <label
              htmlFor="receipt-upload"
              className="mech-btn mech-btn-secondary h-10 px-3 text-xs font-mono-tabular flex items-center gap-1.5"
            >
              <Camera className="w-4 h-4 text-[#E07A2E]" strokeWidth={2} />
              {receiptFile ? 'Ganti Foto Nota' : 'Upload Foto Nota'}
            </label>

            {receiptFile && (
              <span className="font-mono-tabular text-xs text-[#8FB935] flex items-center gap-1">
                {receiptFile.name}
                <button
                  type="button"
                  onClick={() => {
                    setReceiptFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="text-[#8A857E] hover:text-[#EAE6DF]"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={2} />
                </button>
              </span>
            )}

            {!receiptFile && existingReceiptPath && !removeExistingReceipt && (
              <div className="flex items-center gap-2 font-mono-tabular text-xs text-[#EAE6DF]">
                <span>[Nota tersimpan]</span>
                <button
                  type="button"
                  onClick={() => setRemoveExistingReceipt(true)}
                  className="text-[#E57A6C] hover:underline"
                >
                  Hapus nota
                </button>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mech-btn mech-btn-primary h-11 px-5 font-heading text-xs font-bold flex items-center gap-1.5 ml-auto"
          >
            {editingId ? <Save className="w-4 h-4" strokeWidth={2} /> : <Plus className="w-4 h-4" strokeWidth={2} />}
            {submitting ? 'MENYIMPAN...' : editingId ? 'SIMPAN PERUBAHAN' : 'SIMPAN SPAREPART'}
          </button>
        </div>
      </form>

      {/* Daftar Riwayat Sparepart */}
      {spareparts.length === 0 ? (
        <div className="p-8 text-center">
          <Package className="w-6 h-6 text-[#5A5650] mx-auto mb-2" strokeWidth={2} />
          <p className="font-mono-tabular text-xs text-[#8A857E]">
            [EMPTY] Belum ada riwayat penggantian sparepart.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#2A2825]">
          {spareparts.map((sp) => (
            <div
              key={sp.id}
              className="px-4 py-3.5 flex flex-wrap items-start justify-between gap-3 hover:bg-[#22201D] transition-colors duration-100"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-heading text-base font-bold text-[#EAE6DF]">
                    {sp.item_name}
                  </span>
                  {sp.service_item_id && (
                    <span className="font-mono-tabular text-[10px] px-1.5 py-0.5 rounded-[3px] bg-[#0E0E0D] border border-[#33302D] text-[#E07A2E] uppercase">
                      [{sp.service_item_id}]
                    </span>
                  )}
                  <span className="font-mono-tabular text-xs text-[#8A857E]">
                    {formatDateId(sp.replaced_at)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-tabular text-xs text-[#8A857E]">
                  <span>
                    Biaya: <strong className="text-[#EAE6DF]">{formatRupiah(sp.cost)}</strong>
                  </span>
                  {sp.shop_name && <span>Toko/Bengkel: {sp.shop_name}</span>}
                </div>

                {sp.notes && <p className="text-xs text-[#EAE6DF]/80 break-words">{sp.notes}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {sp.receipt_path && (
                  <button
                    type="button"
                    disabled={viewerLoading}
                    onClick={() => openReceiptViewer(sp)}
                    className="mech-btn mech-btn-secondary h-9 px-2.5 text-xs font-mono-tabular flex items-center gap-1 text-[#E07A2E]"
                  >
                    <ImageIcon className="w-3.5 h-3.5" strokeWidth={2} />
                    Lihat Nota
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => startEdit(sp)}
                  className="mech-btn mech-btn-secondary h-9 px-2.5 text-xs font-mono-tabular flex items-center gap-1"
                >
                  <Pencil className="w-3.5 h-3.5" strokeWidth={2} />
                  Edit
                </button>

                {confirmDeleteId === sp.id ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await onDelete(sp);
                      setConfirmDeleteId(null);
                    }}
                    className="mech-btn mech-btn-danger h-9 px-2.5 text-xs font-mono-tabular font-bold"
                  >
                    Hapus?
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(sp.id)}
                    className="mech-btn mech-btn-danger h-9 px-2.5 text-xs font-mono-tabular flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={2} />
                    Hapus
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox Foto Nota */}
      {viewerUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setViewerUrl(null)}
        >
          <div
            className="metal-plate max-w-2xl w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-2.5 border-b border-[#2A2825] bg-[#171614] flex items-center justify-between">
              <span className="font-heading text-sm font-bold text-[#EAE6DF]">
                FOTO NOTA // {viewerTitle}
              </span>
              <button
                type="button"
                onClick={() => setViewerUrl(null)}
                className="mech-btn mech-btn-secondary w-8 h-8 flex items-center justify-center"
                aria-label="Tutup foto nota"
              >
                <X className="w-4 h-4" strokeWidth={2} />
              </button>
            </div>
            <div className="p-3 bg-[#0E0E0D] flex justify-center">
              <img
                src={viewerUrl}
                alt={`Foto nota ${viewerTitle}`}
                className="max-h-[75vh] w-auto object-contain rounded-[3px]"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
