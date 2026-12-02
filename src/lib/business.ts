import type {
  AppBackupPayload,
  DamageItem,
  Expense,
  ExpenseCategory,
  ServiceEvaluation,
  ServiceItem,
  ServiceItemId,
  Sparepart,
} from '../types';

export const DEFAULT_SERVICE_ITEMS: ServiceItem[] = [
  { id: 'oli', name: 'Oli', sort_order: 1, last_changed_at: null, interval_months: 3 },
  { id: 'rem', name: 'Rem', sort_order: 2, last_changed_at: null, interval_months: 6 },
  { id: 'rantai', name: 'Rantai', sort_order: 3, last_changed_at: null, interval_months: 6 },
  { id: 'gir', name: 'Gir', sort_order: 4, last_changed_at: null, interval_months: 24 },
  { id: 'ban', name: 'Ban', sort_order: 5, last_changed_at: null, interval_months: 24 },
  { id: 'aki', name: 'Aki', sort_order: 6, last_changed_at: null, interval_months: 24 },
];

export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string; code: string }[] = [
  { value: 'bensin', label: 'Bensin', code: 'BBM' },
  { value: 'servis & sparepart', label: 'Servis & Sparepart', code: 'SRV' },
  { value: 'pajak/STNK', label: 'Pajak / STNK', code: 'PJK' },
];

/**
 * Mengembalikan tanggal lokal hari ini dalam format YYYY-MM-DD.
 */
export function getTodayLocalDate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Mengurai YYYY-MM-DD menjadi tuple angka [year, month(1-12), day(1-31)].
 */
function parseIsoDate(dateStr: string): [number, number, number] {
  const [y, m, d] = dateStr.split('-').map(Number);
  return [y, m, d];
}

function formatIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Menambahkan N bulan ke tanggal YYYY-MM-DD dengan clamp akhir bulan
 * (mis. 31 Jan + 1 bln -> 28/29 Feb).
 */
export function addMonths(dateStr: string, months: number): string {
  const [year, month, day] = parseIsoDate(dateStr);
  const totalMonths = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (totalMonths % 12) + 1;
  const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
  const clampedDay = Math.min(day, daysInTargetMonth);
  return formatIsoDate(targetYear, targetMonth, clampedDay);
}

/**
 * Selisih hari kalender: targetDate - referenceDate.
 */
export function diffCalendarDays(targetDateStr: string, referenceDateStr: string): number {
  const [ty, tm, td] = parseIsoDate(targetDateStr);
  const [ry, rm, rd] = parseIsoDate(referenceDateStr);
  const targetUtc = Date.UTC(ty, tm - 1, td);
  const refUtc = Date.UTC(ry, rm - 1, rd);
  return Math.round((targetUtc - refUtc) / 86_400_000);
}

/**
 * Mengevaluasi status satu item servis berdasarkan aturan bisnis:
 * - Tanpa tanggal -> "Belum diisi"
 * - > 7 hari sebelum jatuh tempo -> Hijau (ok)
 * - <= 7 hari dan >= 0 -> Kuning (warning)
 * - < 0 (sudah lewat) -> Merah (overdue)
 */
export function evaluateServiceItem(
  item: ServiceItem,
  todayStr: string = getTodayLocalDate(),
): ServiceEvaluation {
  if (!item.last_changed_at) {
    return {
      item,
      dueDate: null,
      daysRemaining: null,
      status: 'empty',
      statusTag: '[NO.DATA]',
      statusLabel: 'Belum diisi',
      progressRatio: 0,
    };
  }

  const dueDate = addMonths(item.last_changed_at, item.interval_months);
  const daysRemaining = diffCalendarDays(dueDate, todayStr);
  const totalSpanDays = Math.max(1, diffCalendarDays(dueDate, item.last_changed_at));
  const progressRatio = Math.max(0, Math.min(1, daysRemaining / totalSpanDays));

  if (daysRemaining < 0) {
    return {
      item,
      dueDate,
      daysRemaining,
      status: 'overdue',
      statusTag: '[OVERDUE]',
      statusLabel: `Lewat ${Math.abs(daysRemaining)} hari`,
      progressRatio: 0,
    };
  }

  if (daysRemaining <= 7) {
    return {
      item,
      dueDate,
      daysRemaining,
      status: 'warning',
      statusTag: '[DUE.7D]',
      statusLabel: daysRemaining === 0 ? 'Jatuh tempo hari ini' : `${daysRemaining} hari lagi`,
      progressRatio,
    };
  }

  return {
    item,
    dueDate,
    daysRemaining,
    status: 'ok',
    statusTag: '[SYS.OK]',
    statusLabel: `${daysRemaining} hari lagi`,
    progressRatio,
  };
}

/**
 * Menentukan apakah tanggal ganti sparepart harus memperbarui last_changed_at.
 * Aturan: hanya perbarui jika tanggal baru LEBIH BARU dari yang tersimpan (atau belum diisi).
 */
export function shouldUpdateLastChangedDate(
  currentLastChangedAt: string | null,
  sparepartDate: string,
): boolean {
  if (!sparepartDate) return false;
  if (!currentLastChangedAt) return true;
  return sparepartDate > currentLastChangedAt;
}

/**
 * Mencocokkan nama sparepart ke ID servis jika user tidak memilih dropdown secara eksplisit.
 */
export function inferServiceItemId(
  explicitId: ServiceItemId | null | undefined,
  itemName: string,
): ServiceItemId | null {
  if (explicitId) return explicitId;
  const normalized = itemName.trim().toLowerCase();
  const exactMap: Record<string, ServiceItemId> = {
    oli: 'oli',
    rem: 'rem',
    rantai: 'rantai',
    gir: 'gir',
    ban: 'ban',
    aki: 'aki',
  };
  return exactMap[normalized] ?? null;
}

/**
 * Menghitung total pengeluaran bulan ini (YYYY-MM) dan rincian per kategori.
 */
export function calculateMonthlyExpenses(
  expenses: Expense[],
  todayStr: string = getTodayLocalDate(),
): {
  monthKey: string;
  total: number;
  byCategory: Record<ExpenseCategory, number>;
  count: number;
} {
  const monthKey = todayStr.slice(0, 7);
  const byCategory: Record<ExpenseCategory, number> = {
    bensin: 0,
    'servis & sparepart': 0,
    'pajak/STNK': 0,
  };

  let total = 0;
  let count = 0;

  for (const exp of expenses) {
    if (exp.date.startsWith(monthKey)) {
      total += exp.amount;
      byCategory[exp.category] = (byCategory[exp.category] ?? 0) + exp.amount;
      count += 1;
    }
  }

  return { monthKey, total, byCategory, count };
}

/**
 * Menghitung jumlah kerusakan aktif (Problem Solved tidak ikut dihitung).
 */
export function countActiveDamages(damages: DamageItem[]): number {
  return damages.filter((d) => !d.is_solved).length;
}

/**
 * Format Rupiah Indonesia.
 */
export function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

/**
 * Format tanggal YYYY-MM-DD ke tampilan Indonesia ringkas (mis. 02 Des 2026).
 */
const MONTH_NAMES_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const FULL_MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatDateId(dateStr: string | null): string {
  if (!dateStr) return 'Belum diisi';
  const [y, m, d] = parseIsoDate(dateStr);
  const monthLabel = MONTH_NAMES_ID[m - 1] ?? String(m);
  return `${String(d).padStart(2, '0')} ${monthLabel} ${y}`;
}

export function formatMonthYearId(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  return `${FULL_MONTH_NAMES_ID[(m || 1) - 1]} ${y}`;
}

/**
 * Membuat URL Google Calendar untuk jatuh tempo servis.
 */
export function buildGoogleCalendarUrl(evaluation: ServiceEvaluation): string | null {
  if (!evaluation.dueDate) return null;
  const startCompact = evaluation.dueDate.replace(/-/g, '');
  const nextDay = addDays(evaluation.dueDate, 1).replace(/-/g, '');
  const title = `Servis Benelli Motobi 200 EVO: ${evaluation.item.name}`;
  const details = [
    `Pengingat servis berkala untuk ${evaluation.item.name}.`,
    `Terakhir ganti: ${formatDateId(evaluation.item.last_changed_at)}`,
    `Interval: ${evaluation.item.interval_months} bulan`,
  ].join('\n');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${startCompact}/${nextDay}`,
    details,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = parseIsoDate(dateStr);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return formatIsoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/**
 * Menghasilkan konten file .ics (RFC 5545) dengan pengingat 7 hari sebelum jatuh tempo.
 */
export function buildIcsContent(evaluation: ServiceEvaluation): string | null {
  if (!evaluation.dueDate) return null;
  const startCompact = evaluation.dueDate.replace(/-/g, '');
  const endCompact = addDays(evaluation.dueDate, 1).replace(/-/g, '');
  const uid = `motobi200-${evaluation.item.id}-${startCompact}@motobi-tracker.local`;
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const summary = `Servis Benelli Motobi 200 EVO: ${evaluation.item.name}`;
  const description = `Jadwal ganti/servis ${evaluation.item.name}. Terakhir ganti: ${formatDateId(
    evaluation.item.last_changed_at,
  )} (batas ${evaluation.item.interval_months} bulan).`;

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Benelli Motobi 200 EVO Tracker//ID',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${nowStamp}`,
    `DTSTART;VALUE=DATE:${startCompact}`,
    `DTEND;VALUE=DATE:${endCompact}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:7 hari lagi jatuh tempo servis ${evaluation.item.name} Motobi 200 EVO`,
    'TRIGGER:-P7D',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

/**
 * Membangun objek backup JSON lengkap.
 */
export function buildBackupPayload(params: {
  serviceItems: ServiceItem[];
  expenses: Expense[];
  damages: DamageItem[];
  spareparts: Sparepart[];
}): AppBackupPayload {
  return {
    app: 'motobi-200-evo-tracker',
    vehicle: 'Benelli Motobi 200 EVO',
    version: 1,
    exported_at: new Date().toISOString(),
    data: {
      service_items: params.serviceItems,
      expenses: params.expenses,
      damages: params.damages,
      spareparts: params.spareparts,
    },
  };
}
