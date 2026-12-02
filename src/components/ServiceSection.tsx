import { useState } from 'react';
import { Calendar, CheckCircle2, Download, Pencil, Save, X } from 'lucide-react';
import {
  buildGoogleCalendarUrl,
  buildIcsContent,
  formatDateId,
} from '../lib/business';
import type { ServiceEvaluation, ServiceItemId } from '../types';

interface ServiceSectionProps {
  evaluations: ServiceEvaluation[];
  busyId: string | null;
  onReplaceToday: (ev: ServiceEvaluation) => Promise<void>;
  onUpdateService: (
    id: ServiceItemId,
    patch: { last_changed_at: string | null; interval_months: number },
  ) => Promise<void>;
}

export function ServiceSection({
  evaluations,
  busyId,
  onReplaceToday,
  onUpdateService,
}: ServiceSectionProps) {
  const [editingId, setEditingId] = useState<ServiceItemId | null>(null);
  const [editDate, setEditDate] = useState<string>('');
  const [editMonths, setEditMonths] = useState<string>('3');

  function startEdit(ev: ServiceEvaluation) {
    setEditingId(ev.item.id);
    setEditDate(ev.item.last_changed_at ?? '');
    setEditMonths(String(ev.item.interval_months));
  }

  async function saveEdit(id: ServiceItemId) {
    const months = Math.max(1, Math.min(120, Number.parseInt(editMonths, 10) || 1));
    await onUpdateService(id, {
      last_changed_at: editDate.trim() ? editDate.trim() : null,
      interval_months: months,
    });
    setEditingId(null);
  }

  function handleDownloadIcs(ev: ServiceEvaluation) {
    const content = buildIcsContent(ev);
    if (!content) return;
    const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `servis-${ev.item.id}-motobi200.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="metal-plate overflow-hidden">
      <div className="px-4 py-3 border-b border-[#2A2825] bg-[#171614] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-heading text-base font-bold text-[#EAE6DF]">
            SERVIS BERKALA // PANEL KOMPONEN
          </h2>
          <p className="text-xs text-[#8A857E] mt-0.5">
            Hijau &gt; 7 hari • Kuning ≤ 7 hari • Merah lewat jatuh tempo. Tombol &quot;Diganti hari ini&quot; otomatis menambah riwayat sparepart.
          </p>
        </div>
        <span className="font-mono-tabular text-[11px] px-2 py-0.5 rounded-[3px] bg-[#0E0E0D] border border-[#33302D] text-[#8A857E]">
          [6 UNIT]
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:gap-px bg-[#2A2825]">
        {evaluations.map((ev) => {
          const isEditing = editingId === ev.item.id;
          const isBusy = busyId === ev.item.id;
          const gcalUrl = buildGoogleCalendarUrl(ev);

          const statusStyles = {
            ok: {
              badge: 'text-[#8FB935] border-[#6B8E23]/60 bg-[#6B8E23]/10',
              ledActive: 'bg-[#6B8E23]',
            },
            warning: {
              badge: 'text-[#E3B54B] border-[#D4A338]/70 bg-[#D4A338]/12',
              ledActive: 'bg-[#D4A338]',
            },
            overdue: {
              badge: 'text-[#F28B7D] border-[#C04A3A] bg-[#C04A3A]/15',
              ledActive: 'bg-[#C04A3A]',
            },
            empty: {
              badge: 'text-[#8A857E] border-[#363330] bg-[#0E0E0D]',
              ledActive: 'bg-[#363330]',
            },
          }[ev.status];

          // Segmented 10-LED gauge
          const totalSegments = 10;
          const litSegments =
            ev.status === 'empty'
              ? 0
              : ev.status === 'overdue'
                ? totalSegments
                : Math.max(1, Math.round(ev.progressRatio * totalSegments));

          return (
            <div key={ev.item.id} className="bg-[#1C1B19] p-4 flex flex-col justify-between gap-3">
              {/* Header Item */}
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-heading text-lg font-bold text-[#EAE6DF]">
                        {ev.item.name}
                      </h3>
                      <span
                        className={`font-mono-tabular text-[11px] px-1.5 py-0.5 rounded-[3px] border ${statusStyles.badge}`}
                      >
                        {ev.statusTag}
                      </span>
                    </div>
                    <p className="font-mono-tabular text-xs text-[#8A857E] mt-0.5">
                      {ev.statusLabel}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => (isEditing ? setEditingId(null) : startEdit(ev))}
                    className="mech-btn mech-btn-secondary px-2.5 h-8 text-xs font-mono-tabular flex items-center gap-1"
                  >
                    {isEditing ? (
                      <>
                        <X className="w-3.5 h-3.5" strokeWidth={2} />
                        Batal
                      </>
                    ) : (
                      <>
                        <Pencil className="w-3.5 h-3.5" strokeWidth={2} />
                        Ubah
                      </>
                    )}
                  </button>
                </div>

                {/* Segmented LED Gauge */}
                <div className="mt-3 flex items-center gap-1" aria-hidden="true">
                  {Array.from({ length: totalSegments }).map((_, idx) => {
                    const isLit = idx < litSegments;
                    return (
                      <span
                        key={idx}
                        className={`h-2 flex-1 rounded-[1px] border border-[#0E0E0D] ${
                          isLit ? statusStyles.ledActive : 'bg-[#0E0E0D]'
                        }`}
                      />
                    );
                  })}
                </div>

                {/* Data Grid / Edit Form */}
                {isEditing ? (
                  <div className="mt-3 p-3 rounded-[3px] bg-[#121211] border border-[#33302D] space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block font-heading text-[11px] font-bold text-[#8A857E] mb-1">
                          TANGGAL TERAKHIR GANTI
                        </label>
                        <input
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          className="sump-input w-full h-10 px-2.5 font-mono-tabular text-xs"
                        />
                      </div>
                      <div>
                        <label className="block font-heading text-[11px] font-bold text-[#8A857E] mb-1">
                          BATAS BULAN
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={120}
                          value={editMonths}
                          onChange={(e) => setEditMonths(e.target.value)}
                          className="sump-input w-full h-10 px-2.5 font-mono-tabular text-xs"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditDate('')}
                        className="font-mono-tabular text-[11px] text-[#8A857E] hover:text-[#EAE6DF] underline"
                      >
                        Kosongkan tanggal
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => saveEdit(ev.item.id)}
                        className="mech-btn mech-btn-primary px-3 h-9 font-heading text-xs font-bold flex items-center gap-1.5"
                      >
                        <Save className="w-3.5 h-3.5" strokeWidth={2} />
                        {isBusy ? 'MENYIMPAN...' : 'SIMPAN PERUBAHAN'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 grid grid-cols-3 gap-2 p-2.5 rounded-[3px] bg-[#0E0E0D] border border-[#2A2825] font-mono-tabular text-xs">
                    <div>
                      <span className="block text-[10px] text-[#8A857E]">TERAKHIR</span>
                      <span className="text-[#EAE6DF]">{formatDateId(ev.item.last_changed_at)}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[#8A857E]">BATAS</span>
                      <span className="text-[#EAE6DF]">{ev.item.interval_months} bln</span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[#8A857E]">JATUH TEMPO</span>
                      <span className="text-[#EAE6DF]">
                        {ev.dueDate ? formatDateId(ev.dueDate) : 'Belum diisi'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Action Controls */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onReplaceToday(ev)}
                  className="mech-btn mech-btn-primary flex-1 min-w-[160px] h-10 px-3 font-heading text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" strokeWidth={2} />
                  {isBusy ? 'MEMPROSES...' : 'DIGANTI HARI INI'}
                </button>

                {gcalUrl && (
                  <a
                    href={gcalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mech-btn mech-btn-secondary h-10 px-2.5 text-xs font-mono-tabular flex items-center gap-1.5"
                    title="Tambah jadwal jatuh tempo ke Google Calendar"
                  >
                    <Calendar className="w-3.5 h-3.5 text-[#E07A2E]" strokeWidth={2} />
                    Google Cal
                  </a>
                )}

                {ev.dueDate && (
                  <button
                    type="button"
                    onClick={() => handleDownloadIcs(ev)}
                    className="mech-btn mech-btn-secondary h-10 px-2.5 text-xs font-mono-tabular flex items-center gap-1.5"
                    title="Unduh file .ics untuk kalender HP/Laptop"
                  >
                    <Download className="w-3.5 h-3.5 text-[#8A857E]" strokeWidth={2} />
                    .ics
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
