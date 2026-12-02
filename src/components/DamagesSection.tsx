import { useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, RotateCcw, Save, Trash2, Wrench, X } from 'lucide-react';
import type { DamageItem } from '../types';

interface DamagesSectionProps {
  damages: DamageItem[];
  onCreate: (input: { title: string; notes: string }) => Promise<void>;
  onUpdate: (
    id: string,
    input: { title?: string; notes?: string; is_solved?: boolean },
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function DamagesSection({
  damages,
  onCreate,
  onUpdate,
  onDelete,
}: DamagesSectionProps) {
  const [activeTab, setActiveTab] = useState<'active' | 'solved'>('active');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const activeItems = damages.filter((d) => !d.is_solved);
  const solvedItems = damages.filter((d) => d.is_solved);
  const visibleItems = activeTab === 'active' ? activeItems : solvedItems;

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setNotes('');
  }

  function startEdit(item: DamageItem) {
    setEditingId(item.id);
    setTitle(item.title);
    setNotes(item.notes);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      if (editingId) {
        await onUpdate(editingId, { title, notes });
      } else {
        await onCreate({ title, notes });
      }
      resetForm();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="metal-plate overflow-hidden">
      <div className="px-4 py-3 border-b border-[#2A2825] bg-[#171614] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-heading text-base font-bold text-[#EAE6DF]">
            KERUSAKAN // TO-DO PERBAIKAN
          </h2>
          <p className="text-xs text-[#8A857E] mt-0.5">
            Centang selesai untuk memindahkan item ke tab Problem Solved (tidak ikut dihitung di ringkasan).
          </p>
        </div>
        <span className="font-mono-tabular text-[11px] px-2 py-0.5 rounded-[3px] bg-[#0E0E0D] border border-[#33302D] text-[#D4A338]">
          [AKTIF: {activeItems.length}]
        </span>
      </div>

      {/* Form Input Manual */}
      <form onSubmit={handleSubmit} className="p-4 border-b border-[#2A2825] bg-[#161513] space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-heading text-xs font-bold text-[#E07A2E]">
            {editingId ? '[EDIT KERUSAKAN]' : '[CATAT KERUSAKAN BARU]'}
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block font-heading text-[11px] font-bold text-[#8A857E] mb-1">
              KELUHAN / KERUSAKAN
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Mis. Lampu sein kanan belakang mati"
              className="sump-input w-full h-11 px-3 text-sm"
              required
            />
          </div>
          <div>
            <label className="block font-heading text-[11px] font-bold text-[#8A857E] mb-1">
              CATATAN (OPSIONAL)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Mis. Cek soket di bawah jok"
              className="sump-input w-full h-11 px-3 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="mech-btn mech-btn-primary h-11 px-5 font-heading text-xs font-bold flex items-center gap-1.5"
          >
            {editingId ? <Save className="w-4 h-4" strokeWidth={2} /> : <Plus className="w-4 h-4" strokeWidth={2} />}
            {submitting ? 'MENYIMPAN...' : editingId ? 'SIMPAN PERUBAHAN' : 'TAMBAH KE DAFTAR'}
          </button>
        </div>
      </form>

      {/* Tabs Aktif vs Problem Solved */}
      <div className="px-4 py-2.5 border-b border-[#2A2825] bg-[#141312] flex items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('active')}
          className={`mech-btn h-9 px-3.5 font-heading text-xs font-bold ${
            activeTab === 'active' ? 'mech-btn-primary' : 'mech-btn-secondary'
          }`}
        >
          Daftar Aktif ({activeItems.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('solved')}
          className={`mech-btn h-9 px-3.5 font-heading text-xs font-bold ${
            activeTab === 'solved' ? 'mech-btn-primary' : 'mech-btn-secondary'
          }`}
        >
          Problem Solved ({solvedItems.length})
        </button>
      </div>

      {/* List */}
      {visibleItems.length === 0 ? (
        <div className="p-8 text-center">
          <Wrench className="w-6 h-6 text-[#5A5650] mx-auto mb-2" strokeWidth={2} />
          <p className="font-mono-tabular text-xs text-[#8A857E]">
            {activeTab === 'active'
              ? '[CLEAR] Tidak ada kerusakan aktif.'
              : '[EMPTY] Belum ada riwayat Problem Solved.'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#2A2825]">
          {visibleItems.map((item) => (
            <div
              key={item.id}
              className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-[#22201D] transition-colors duration-100"
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                {!item.is_solved ? (
                  <button
                    type="button"
                    onClick={() => onUpdate(item.id, { is_solved: true })}
                    title="Tandai selesai (pindah ke Problem Solved)"
                    aria-label={`Tandai ${item.title} selesai`}
                    className="mt-0.5 w-7 h-7 rounded-[3px] bg-[#0E0E0D] border border-[#363330] hover:border-[#6B8E23] flex items-center justify-center shrink-0 text-transparent hover:text-[#6B8E23] transition-colors duration-100"
                  >
                    <Check className="w-4 h-4" strokeWidth={2.5} />
                  </button>
                ) : (
                  <span className="mt-0.5 w-7 h-7 rounded-[3px] bg-[#6B8E23]/20 border border-[#6B8E23]/60 flex items-center justify-center shrink-0 text-[#8FB935]">
                    <Check className="w-4 h-4" strokeWidth={2.5} />
                  </span>
                )}

                <div className="min-w-0">
                  <p
                    className={`text-sm font-medium break-words ${
                      item.is_solved ? 'line-through text-[#8A857E]' : 'text-[#EAE6DF]'
                    }`}
                  >
                    {item.title}
                  </p>
                  {item.notes && (
                    <p className="text-xs text-[#8A857E] mt-0.5 break-words">{item.notes}</p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {item.is_solved ? (
                  <button
                    type="button"
                    onClick={() => onUpdate(item.id, { is_solved: false })}
                    className="mech-btn mech-btn-secondary h-9 px-2.5 text-xs font-mono-tabular flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[#E07A2E]" strokeWidth={2} />
                    Kembalikan
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onUpdate(item.id, { is_solved: true })}
                    className="mech-btn mech-btn-secondary h-9 px-2.5 text-xs font-mono-tabular flex items-center gap-1 text-[#8FB935]"
                  >
                    <Check className="w-3.5 h-3.5" strokeWidth={2} />
                    Selesai
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => startEdit(item)}
                  className="mech-btn mech-btn-secondary h-9 px-2.5 text-xs font-mono-tabular flex items-center gap-1"
                >
                  <Pencil className="w-3.5 h-3.5" strokeWidth={2} />
                  Edit
                </button>

                {confirmDeleteId === item.id ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await onDelete(item.id);
                      setConfirmDeleteId(null);
                    }}
                    className="mech-btn mech-btn-danger h-9 px-2.5 text-xs font-mono-tabular font-bold"
                  >
                    Hapus?
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(item.id)}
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
    </section>
  );
}
