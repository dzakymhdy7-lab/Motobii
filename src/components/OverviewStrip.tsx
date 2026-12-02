import { AlertTriangle, CheckCircle2, Receipt, Wrench } from 'lucide-react';
import {
  formatDateId,
  formatMonthYearId,
  formatRupiah,
} from '../lib/business';
import type { ExpenseCategory, ServiceEvaluation } from '../types';

interface OverviewStripProps {
  evaluations: ServiceEvaluation[];
  monthlyExpenses: {
    monthKey: string;
    total: number;
    byCategory: Record<ExpenseCategory, number>;
    count: number;
  };
  activeDamageCount: number;
  onQuickReplaceToday: (evalItem: ServiceEvaluation) => void;
  onJumpSection: (tab: 'servis' | 'pengeluaran' | 'kerusakan' | 'sparepart') => void;
  busyServiceId: string | null;
}

export function OverviewStrip({
  evaluations,
  monthlyExpenses,
  activeDamageCount,
  onQuickReplaceToday,
  onJumpSection,
  busyServiceId,
}: OverviewStripProps) {
  const overdueItems = evaluations.filter((e) => e.status === 'overdue');
  const warningItems = evaluations.filter((e) => e.status === 'warning');
  const okItems = evaluations.filter((e) => e.status === 'ok');
  const emptyItems = evaluations.filter((e) => e.status === 'empty');

  return (
    <section aria-label="Ringkasan Motor" className="space-y-3">
      {/* Peringatan Merah untuk item lewat jatuh tempo */}
      {overdueItems.length > 0 && (
        <div
          role="alert"
          className="rounded-[4px] bg-[#261614] border border-[#C04A3A] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#C04A3A]/35">
            <div className="flex items-center gap-2 text-[#F28B7D]">
              <AlertTriangle className="w-4 h-4 shrink-0 text-[#C04A3A]" strokeWidth={2} />
              <span className="font-heading text-sm font-bold tracking-wider">
                [PERINGATAN] {overdueItems.length} ITEM SERVIS LEWAT JATUH TEMPO
              </span>
            </div>
            <span className="font-mono-tabular text-[11px] text-[#F28B7D]">
              SEGERA LAKUKAN PENGGANTIAN
            </span>
          </div>

          <div className="divide-y divide-[#C04A3A]/25 mt-1">
            {overdueItems.map((ev) => (
              <div
                key={ev.item.id}
                className="py-2.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="inline-block w-2 h-2 rounded-full bg-[#C04A3A] shadow-[0_0_6px_rgba(192,74,58,0.8)]" />
                    <span className="font-heading text-base font-bold text-[#EAE6DF]">
                      {ev.item.name}
                    </span>
                    <span className="font-mono-tabular text-xs px-1.5 py-0.5 rounded-[3px] bg-[#121211] border border-[#C04A3A]/60 text-[#F28B7D]">
                      {ev.statusLabel}
                    </span>
                  </div>
                  <p className="font-mono-tabular text-[11px] text-[#EAE6DF]/70 mt-0.5">
                    Jatuh tempo: {formatDateId(ev.dueDate)} • Terakhir: {formatDateId(ev.item.last_changed_at)}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={busyServiceId === ev.item.id}
                  onClick={() => onQuickReplaceToday(ev)}
                  className="mech-btn mech-btn-primary px-3 h-9 text-xs font-heading font-bold flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2} />
                  {busyServiceId === ev.item.id ? 'MENYIMPAN...' : 'DIGANTI HARI INI'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Panel Ringkasan Satu Layar */}
      <div className="metal-plate overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[#2A2825] bg-[#171614] flex flex-wrap items-center justify-between gap-2">
          <span className="font-heading text-xs font-bold text-[#8A857E]">
            RINGKASAN SATU LAYAR // MOTOBI 200 EVO
          </span>
          <div className="flex items-center gap-3 font-mono-tabular text-[11px]">
            <span className="text-[#6B8E23]">OK:{okItems.length}</span>
            <span className="text-[#D4A338]">≤7H:{warningItems.length}</span>
            <span className="text-[#C04A3A]">LEWAT:{overdueItems.length}</span>
            <span className="text-[#8A857E]">KOSONG:{emptyItems.length}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#2A2825]">
          {/* Blok 1: Status 6 Item Servis */}
          <div className="lg:col-span-6 p-3.5">
            <div className="flex items-center justify-between mb-2.5">
              <span className="font-heading text-xs font-bold text-[#8A857E]">
                STATUS SERVIS BERKALA (6 ITEM)
              </span>
              <button
                type="button"
                onClick={() => onJumpSection('servis')}
                className="font-mono-tabular text-[11px] text-[#E07A2E] hover:underline"
              >
                [LIHAT DETAIL]
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {evaluations.map((ev) => {
                const colorMap = {
                  ok: {
                    dot: 'bg-[#6B8E23]',
                    border: 'border-[#6B8E23]/40',
                    text: 'text-[#8FB935]',
                  },
                  warning: {
                    dot: 'bg-[#D4A338]',
                    border: 'border-[#D4A338]/50',
                    text: 'text-[#E3B54B]',
                  },
                  overdue: {
                    dot: 'bg-[#C04A3A]',
                    border: 'border-[#C04A3A]/70',
                    text: 'text-[#F28B7D]',
                  },
                  empty: {
                    dot: 'bg-[#5A5650]',
                    border: 'border-[#33302D]',
                    text: 'text-[#8A857E]',
                  },
                }[ev.status];

                return (
                  <button
                    key={ev.item.id}
                    type="button"
                    onClick={() => onJumpSection('servis')}
                    className={`text-left bg-[#0E0E0D] border ${colorMap.border} rounded-[3px] px-2.5 py-2 hover:border-[#E07A2E]/60 transition-colors duration-100`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-heading text-xs font-bold text-[#EAE6DF]">
                        {ev.item.name}
                      </span>
                      <span className={`w-2 h-2 rounded-full shrink-0 ${colorMap.dot}`} />
                    </div>
                    <p className={`font-mono-tabular text-[11px] mt-1 truncate ${colorMap.text}`}>
                      {ev.statusLabel}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Blok 2: Pengeluaran Bulan Ini */}
          <div className="lg:col-span-3 p-3.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-heading text-xs font-bold text-[#8A857E]">
                  PENGELUARAN BULAN INI
                </span>
                <Receipt className="w-3.5 h-3.5 text-[#8A857E]" strokeWidth={2} />
              </div>
              <p className="font-mono-tabular text-[11px] text-[#8A857E] mt-0.5">
                {formatMonthYearId(monthlyExpenses.monthKey)} ({monthlyExpenses.count} entri)
              </p>
              <p className="font-mono-tabular text-2xl font-bold text-[#EAE6DF] mt-2">
                {formatRupiah(monthlyExpenses.total)}
              </p>
            </div>

            <div className="mt-3 pt-2.5 border-t border-[#2A2825] space-y-1 font-mono-tabular text-[11px]">
              <div className="flex justify-between text-[#8A857E]">
                <span>[BBM] Bensin</span>
                <span className="text-[#EAE6DF]">{formatRupiah(monthlyExpenses.byCategory.bensin)}</span>
              </div>
              <div className="flex justify-between text-[#8A857E]">
                <span>[SRV] Servis/Part</span>
                <span className="text-[#EAE6DF]">
                  {formatRupiah(monthlyExpenses.byCategory['servis & sparepart'])}
                </span>
              </div>
              <div className="flex justify-between text-[#8A857E]">
                <span>[PJK] Pajak/STNK</span>
                <span className="text-[#EAE6DF]">
                  {formatRupiah(monthlyExpenses.byCategory['pajak/STNK'])}
                </span>
              </div>
            </div>
          </div>

          {/* Blok 3: Kerusakan Belum Selesai */}
          <div className="lg:col-span-3 p-3.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-heading text-xs font-bold text-[#8A857E]">
                  KERUSAKAN AKTIF
                </span>
                <Wrench className="w-3.5 h-3.5 text-[#8A857E]" strokeWidth={2} />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span
                  className={`font-mono-tabular text-3xl font-bold ${
                    activeDamageCount > 0 ? 'text-[#D4A338]' : 'text-[#6B8E23]'
                  }`}
                >
                  {activeDamageCount}
                </span>
                <span className="font-mono-tabular text-xs text-[#8A857E]">
                  {activeDamageCount === 0 ? 'tidak ada keluhan' : 'perlu perbaikan'}
                </span>
              </div>
              <p className="text-[11px] text-[#8A857E] mt-1">
                Item di tab Problem Solved tidak ikut dihitung.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onJumpSection('kerusakan')}
              className="mech-btn mech-btn-secondary mt-3 w-full h-9 font-heading text-xs font-bold"
            >
              BUKA DAFTAR KERUSAKAN
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
