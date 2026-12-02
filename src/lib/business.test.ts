import { describe, expect, it } from 'vitest';
import {
  addMonths,
  buildBackupPayload,
  buildGoogleCalendarUrl,
  buildIcsContent,
  calculateMonthlyExpenses,
  countActiveDamages,
  DEFAULT_SERVICE_ITEMS,
  diffCalendarDays,
  evaluateServiceItem,
  inferServiceItemId,
  shouldUpdateLastChangedDate,
} from './business';
import type { DamageItem, Expense, ServiceItem } from '../types';

describe('Aturan Bisnis Benelli Motobi 200 EVO', () => {
  it('memiliki 6 item servis default dengan batas bulan sesuai spesifikasi dan tanpa tanggal awal', () => {
    expect(DEFAULT_SERVICE_ITEMS).toHaveLength(6);
    const intervals = Object.fromEntries(DEFAULT_SERVICE_ITEMS.map((i) => [i.id, i.interval_months]));
    expect(intervals).toEqual({
      oli: 3,
      rem: 6,
      rantai: 6,
      gir: 24,
      ban: 24,
      aki: 24,
    });
    expect(DEFAULT_SERVICE_ITEMS.every((i) => i.last_changed_at === null)).toBe(true);
  });

  it('menghitung jatuh tempo servis = tanggal terakhir ganti + batas bulan dengan clamp akhir bulan', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29'); // tahun kabisat
    expect(addMonths('2026-03-15', 3)).toBe('2026-06-15');
    expect(addMonths('2026-11-10', 24)).toBe('2028-11-10');
  });

  it('menghitung status servis: Belum diisi, Hijau (>7 hari), Kuning (<=7 hari), Merah (lewat)', () => {
    const base: ServiceItem = {
      id: 'oli',
      name: 'Oli',
      sort_order: 1,
      last_changed_at: null,
      interval_months: 3,
    };

    const emptyEval = evaluateServiceItem(base, '2026-12-02');
    expect(emptyEval.status).toBe('empty');
    expect(emptyEval.statusLabel).toBe('Belum diisi');
    expect(emptyEval.dueDate).toBeNull();

    // Terakhir ganti 2026-09-10 + 3 bulan => jatuh tempo 2026-12-10
    const itemWithDate: ServiceItem = { ...base, last_changed_at: '2026-09-10' };

    // 8 hari sebelum jatuh tempo -> Hijau (ok)
    const okEval = evaluateServiceItem(itemWithDate, '2026-12-02');
    expect(okEval.dueDate).toBe('2026-12-10');
    expect(okEval.daysRemaining).toBe(8);
    expect(okEval.status).toBe('ok');

    // Tepat 7 hari sebelum jatuh tempo -> Kuning (warning)
    const warn7Eval = evaluateServiceItem(itemWithDate, '2026-12-03');
    expect(warn7Eval.daysRemaining).toBe(7);
    expect(warn7Eval.status).toBe('warning');

    // Tepat di hari jatuh tempo (0 hari) -> Kuning (warning)
    const warn0Eval = evaluateServiceItem(itemWithDate, '2026-12-10');
    expect(warn0Eval.daysRemaining).toBe(0);
    expect(warn0Eval.status).toBe('warning');

    // 1 hari lewat jatuh tempo -> Merah (overdue)
    const overdueEval = evaluateServiceItem(itemWithDate, '2026-12-11');
    expect(overdueEval.daysRemaining).toBe(-1);
    expect(overdueEval.status).toBe('overdue');
    expect(overdueEval.statusLabel).toBe('Lewat 1 hari');
  });

  it('memperbarui tanggal terakhir ganti dari sparepart HANYA jika lebih baru dari tersimpan', () => {
    expect(shouldUpdateLastChangedDate(null, '2026-10-01')).toBe(true);
    expect(shouldUpdateLastChangedDate('2026-10-01', '2026-10-01')).toBe(false);
    expect(shouldUpdateLastChangedDate('2026-10-01', '2026-09-15')).toBe(false);
    expect(shouldUpdateLastChangedDate('2026-10-01', '2026-10-02')).toBe(true);
  });

  it('mencocokkan nama item sparepart ke id servis jika tidak dipilih eksplisit', () => {
    expect(inferServiceItemId(null, 'Oli')).toBe('oli');
    expect(inferServiceItemId(null, '  rantai ')).toBe('rantai');
    expect(inferServiceItemId('ban', 'Ban Depan Pirelli')).toBe('ban');
    expect(inferServiceItemId(null, 'Kabel Kopling')).toBeNull();
  });

  it('menghitung pengeluaran bulan ini secara akurat tanpa mencampur bulan lain', () => {
    const expenses: Expense[] = [
      { id: '1', category: 'bensin', amount: 45000, date: '2026-12-01', notes: 'Pertamax' },
      { id: '2', category: 'servis & sparepart', amount: 150000, date: '2026-12-02', notes: 'Ganti oli' },
      { id: '3', category: 'pajak/STNK', amount: 300000, date: '2026-11-28', notes: 'Bulan lalu' },
    ];
    const summary = calculateMonthlyExpenses(expenses, '2026-12-02');
    expect(summary.monthKey).toBe('2026-12');
    expect(summary.total).toBe(195000);
    expect(summary.count).toBe(2);
    expect(summary.byCategory.bensin).toBe(45000);
    expect(summary.byCategory['servis & sparepart']).toBe(150000);
    expect(summary.byCategory['pajak/STNK']).toBe(0);
  });

  it('tidak menghitung kerusakan di tab Problem Solved pada ringkasan aktif', () => {
    const damages: DamageItem[] = [
      { id: '1', title: 'Lampu sein kanan kedip cepat', notes: '', is_solved: false, solved_at: null },
      { id: '2', title: 'Kabel gas seret', notes: '', is_solved: true, solved_at: '2026-12-01T10:00:00Z' },
      { id: '3', title: 'Standar samping kendor', notes: '', is_solved: false, solved_at: null },
    ];
    expect(countActiveDamages(damages)).toBe(2);
  });

  it('menghasilkan link Google Calendar dan file .ics dengan alarm H-7', () => {
    const evalItem = evaluateServiceItem(
      { id: 'oli', name: 'Oli', sort_order: 1, last_changed_at: '2026-09-10', interval_months: 3 },
      '2026-12-02',
    );
    const gcal = buildGoogleCalendarUrl(evalItem);
    expect(gcal).toContain('dates=20261210%2F20261211');
    expect(gcal).toContain('Benelli+Motobi+200+EVO');

    const ics = buildIcsContent(evalItem);
    expect(ics).toContain('DTSTART;VALUE=DATE:20261210');
    expect(ics).toContain('TRIGGER:-P7D');
  });

  it('membangun payload backup JSON lengkap', () => {
    const payload = buildBackupPayload({
      serviceItems: DEFAULT_SERVICE_ITEMS,
      expenses: [],
      damages: [],
      spareparts: [],
    });
    expect(payload.vehicle).toBe('Benelli Motobi 200 EVO');
    expect(payload.data.service_items).toHaveLength(6);
  });

  it('diffCalendarDays menghitung selisih hari eksak', () => {
    expect(diffCalendarDays('2026-12-10', '2026-12-02')).toBe(8);
    expect(diffCalendarDays('2026-12-01', '2026-12-02')).toBe(-1);
  });
});
