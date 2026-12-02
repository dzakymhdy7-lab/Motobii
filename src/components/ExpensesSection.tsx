import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Receipt, Save, Trash2, X } from 'lucide-react';
import { EXPENSE_CATEGORIES, formatDateId, formatRupiah, getTodayLocalDate } from '../lib/business';
import type { Expense, ExpenseCategory } from '../types';

interface ExpensesSectionProps {
  expenses: Expense[];
  onCreate: (input: {
    category: ExpenseCategory;
    amount: number;
    date: string;
    notes: string;
  }) => Promise<void>;
  onUpdate: (
    id: string,
    input: {
      category: ExpenseCategory;
      amount: number;
      date: string;
      notes: string;
    },
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function ExpensesSection({
  expenses,
  onCreate,
  onUpdate,
  onDelete,
}: ExpensesSectionProps) {
  const [category, setCategory] = useState<ExpenseCategory>('bensin');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayLocalDate());
  const [notes, setNotes] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterCat, setFilterCat] = useState<'all' | ExpenseCategory>('all');
  const [submitting, setSubmitting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  function resetForm() {
    setEditingId(null);
    setCategory('bensin');
    setAmount('');
    setDate(getTodayLocalDate());
    setNotes('');
  }

  function startEdit(exp: Expense) {
    setEditingId(exp.id);
    setCategory(exp.category);
    setAmount(String(exp.amount));
    setDate(exp.date);
    setNotes(exp.notes);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const numericAmount = Number(amount.replace(/[^\d]/g, ''));
    if (!Number.isFinite(numericAmount) || numericAmount < 0 || !date) return;

    setSubmitting(true);
    try {
      if (editingId) {
        await onUpdate(editingId, { category, amount: numericAmount, date, notes });
      } else {
        await onCreate({ category, amount: numericAmount, date, notes });
      }
      resetForm();
    } finally {
      setSubmitting(false);
    }
  }

  const filtered =
    filterCat === 'all' ? expenses : expenses.filter((e) => e.category === filterCat);

  const filteredTotal = filtered.reduce((sum, item) => sum + item.amount, 0);

  return (
    <section className="metal-plate overflow-hidden">
      <div className="px-4 py-3 border-b border-[#2A2825] bg-[#171614] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-heading text-base font-bold text-[#EAE6DF]">
            LOG PENGELUARAN // KEUANGAN MOTOR
          </h2>
          <p className="text-xs text-[#8A857E] mt-0.5">
            Biaya sparepart tidak otomatis masuk ke sini — catat pengeluaran secara terpisah.
          </p>
        </div>
        <span className="font-mono-tabular text-[11px] px-2 py-0.5 rounded-[3px] bg-[#0E0E0D] border border-[#33302D] text-[#8A857E]">
          [{expenses.length} ENTRI]
        </span>
      </div>

      {/* Form Input Manual */}
      <form onSubmit={handleSubmit} className="p-4 border-b border-[#2A2825] bg-[#161513] space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-heading text-xs font-bold text-[#E07A2E]">
            {editingId ? '[EDIT PENGELUARAN]' : '[TAMBAH PENGELUARAN]'}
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block font-heading text-[11px] font-bold text-[#8A857E] mb-1">
              KATEGORI
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="sump-input w-full h-11 px-3 text-sm"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-heading text-[11px] font-bold text-[#8A857E] mb-1">
              JUMLAH (RP)
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              step="100"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="50000"
              className="sump-input w-full h-11 px-3 font-mono-tabular text-sm"
              required
            />
          </div>

          <div>
            <label className="block font-heading text-[11px] font-bold text-[#8A857E] mb-1">
              TANGGAL
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="sump-input w-full h-11 px-3 font-mono-tabular text-sm"
              required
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
              placeholder="Mis. Pertamax full tank"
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
            {submitting ? 'MENYIMPAN...' : editingId ? 'SIMPAN PERUBAHAN' : 'CATAT PENGELUARAN'}
          </button>
        </div>
      </form>

      {/* Filter Kategori */}
      <div className="px-4 py-2.5 border-b border-[#2A2825] flex flex-wrap items-center justify-between gap-2 bg-[#141312]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilterCat('all')}
            className={`mech-btn h-8 px-2.5 font-mono-tabular text-xs ${
              filterCat === 'all' ? 'mech-btn-primary' : 'mech-btn-secondary'
            }`}
          >
            Semua
          </button>
          {EXPENSE_CATEGORIES.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => setFilterCat(c.value)}
              className={`mech-btn h-8 px-2.5 font-mono-tabular text-xs ${
                filterCat === c.value ? 'mech-btn-primary' : 'mech-btn-secondary'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <span className="font-mono-tabular text-xs text-[#EAE6DF]">
          Total Tampil: <strong className="text-[#E07A2E]">{formatRupiah(filteredTotal)}</strong>
        </span>
      </div>

      {/* Daftar Pengeluaran */}
      {filtered.length === 0 ? (
        <div className="p-8 text-center">
          <Receipt className="w-6 h-6 text-[#5A5650] mx-auto mb-2" strokeWidth={2} />
          <p className="font-mono-tabular text-xs text-[#8A857E]">
            [EMPTY] Belum ada data pengeluaran{filterCat !== 'all' ? ` untuk kategori ${filterCat}` : ''}.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#2A2825]">
          {filtered.map((exp) => {
            const catMeta = EXPENSE_CATEGORIES.find((c) => c.value === exp.category);
            return (
              <div
                key={exp.id}
                className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-[#22201D] transition-colors duration-100"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-tabular text-[11px] px-1.5 py-0.5 rounded-[3px] bg-[#0E0E0D] border border-[#33302D] text-[#E07A2E]">
                      [{catMeta?.code ?? 'EXP'}]
                    </span>
                    <span className="font-mono-tabular text-xs text-[#8A857E]">
                      {formatDateId(exp.date)}
                    </span>
                    <span className="text-xs text-[#EAE6DF]/80">{exp.category}</span>
                  </div>
                  {exp.notes && <p className="text-sm text-[#EAE6DF] mt-1 break-words">{exp.notes}</p>}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono-tabular text-sm font-bold text-[#EAE6DF] mr-1">
                    {formatRupiah(exp.amount)}
                  </span>

                  <button
                    type="button"
                    onClick={() => startEdit(exp)}
                    aria-label="Edit pengeluaran"
                    className="mech-btn mech-btn-secondary h-9 px-2.5 text-xs font-mono-tabular flex items-center gap-1"
                  >
                    <Pencil className="w-3.5 h-3.5" strokeWidth={2} />
                    Edit
                  </button>

                  {confirmDeleteId === exp.id ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await onDelete(exp.id);
                        setConfirmDeleteId(null);
                      }}
                      className="mech-btn mech-btn-danger h-9 px-2.5 text-xs font-mono-tabular font-bold"
                    >
                      Hapus?
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(exp.id)}
                      aria-label="Hapus pengeluaran"
                      className="mech-btn mech-btn-danger h-9 px-2.5 text-xs font-mono-tabular flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={2} />
                      Hapus
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
