import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Download,
  Gauge,
  Package,
  Receipt,
  RefreshCw,
  Settings,
  Wrench,
} from 'lucide-react';
import { DamagesSection } from './components/DamagesSection';
import { ExpensesSection } from './components/ExpensesSection';
import { OverviewStrip } from './components/OverviewStrip';
import { PasscodeGate } from './components/PasscodeGate';
import { ServiceSection } from './components/ServiceSection';
import { SettingsPanel } from './components/SettingsPanel';
import { SparepartsSection } from './components/SparepartsSection';
import {
  createDamage,
  createExpense,
  deleteDamage,
  deleteExpense,
  deleteSparepart,
  fetchAllGarageData,
  markServiceReplacedToday,
  saveSparepart,
  updateDamage,
  updateExpense,
  updateServiceItem,
} from './lib/api';
import {
  buildBackupPayload,
  calculateMonthlyExpenses,
  countActiveDamages,
  DEFAULT_SERVICE_ITEMS,
  evaluateServiceItem,
  getTodayLocalDate,
} from './lib/business';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import type {
  DamageItem,
  Expense,
  ExpenseCategory,
  ServiceEvaluation,
  ServiceItem,
  ServiceItemId,
  Sparepart,
} from './types';

type ActiveTab = 'ringkasan' | 'servis' | 'pengeluaran' | 'kerusakan' | 'sparepart' | 'sistem';

export function App() {
  const [authReady, setAuthReady] = useState(false);
  const [unlocked, setUnlocked] = useState(false);

  const [serviceItems, setServiceItems] = useState<ServiceItem[]>(DEFAULT_SERVICE_ITEMS);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [damages, setDamages] = useState<DamageItem[]>([]);
  const [spareparts, setSpareparts] = useState<Sparepart[]>([]);

  const [activeTab, setActiveTab] = useState<ActiveTab>('ringkasan');
  const [loadingData, setLoadingData] = useState(false);
  const [busyServiceId, setBusyServiceId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ type, text });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  }, []);

  const loadData = useCallback(async () => {
    setLoadingData(true);
    try {
      const data = await fetchAllGarageData();
      setServiceItems(data.serviceItems);
      setExpenses(data.expenses);
      setDamages(data.damages);
      setSpareparts(data.spareparts);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat data dari Supabase.', 'err');
    } finally {
      setLoadingData(false);
    }
  }, [showToast]);

  // Cek sesi tersimpan di perangkat
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthReady(true);
      setUnlocked(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setUnlocked(Boolean(data.session));
      setAuthReady(true);
    });

    const { data: authSub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUnlocked(Boolean(session));
    });

    return () => {
      authSub.subscription.unsubscribe();
    };
  }, []);

  // Load awal + sinkronisasi real-time laptop <-> HP
  useEffect(() => {
    if (!unlocked || !supabase) return;
    void loadData();

    const channel = supabase
      .channel('motobi-realtime-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'service_items' }, () => {
        void loadData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses' }, () => {
        void loadData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'damages' }, () => {
        void loadData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'spareparts' }, () => {
        void loadData();
      })
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [unlocked, loadData]);

  const todayStr = getTodayLocalDate();

  const evaluations = useMemo(
    () =>
      [...serviceItems]
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((item) => evaluateServiceItem(item, todayStr)),
    [serviceItems, todayStr],
  );

  const overdueEvaluations = useMemo(
    () => evaluations.filter((e) => e.status === 'overdue'),
    [evaluations],
  );

  const monthlyExpenses = useMemo(
    () => calculateMonthlyExpenses(expenses, todayStr),
    [expenses, todayStr],
  );

  const activeDamageCount = useMemo(() => countActiveDamages(damages), [damages]);

  async function handleReplaceToday(ev: ServiceEvaluation) {
    setBusyServiceId(ev.item.id);
    try {
      const { serviceItem, sparepart } = await markServiceReplacedToday(ev.item);
      setServiceItems((prev) => prev.map((s) => (s.id === serviceItem.id ? serviceItem : s)));
      setSpareparts((prev) => [sparepart, ...prev]);
      showToast(`${ev.item.name} ditandai diganti hari ini & dicatat ke riwayat sparepart.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui servis.', 'err');
    } finally {
      setBusyServiceId(null);
    }
  }

  async function handleUpdateService(
    id: ServiceItemId,
    patch: { last_changed_at: string | null; interval_months: number },
  ) {
    setBusyServiceId(id);
    try {
      const updated = await updateServiceItem(id, patch);
      setServiceItems((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      showToast(`Pengaturan servis ${updated.name} diperbarui.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan servis.', 'err');
    } finally {
      setBusyServiceId(null);
    }
  }

  async function handleCreateExpense(input: {
    category: ExpenseCategory;
    amount: number;
    date: string;
    notes: string;
  }) {
    try {
      const created = await createExpense(input);
      setExpenses((prev) => [created, ...prev]);
      showToast('Pengeluaran berhasil dicatat.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mencatat pengeluaran.', 'err');
    }
  }

  async function handleUpdateExpense(
    id: string,
    input: { category: ExpenseCategory; amount: number; date: string; notes: string },
  ) {
    try {
      const updated = await updateExpense(id, input);
      setExpenses((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
      showToast('Pengeluaran diperbarui.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah pengeluaran.', 'err');
    }
  }

  async function handleDeleteExpense(id: string) {
    try {
      await deleteExpense(id);
      setExpenses((prev) => prev.filter((e) => e.id !== id));
      showToast('Pengeluaran dihapus.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus pengeluaran.', 'err');
    }
  }

  async function handleCreateDamage(input: { title: string; notes: string }) {
    try {
      const created = await createDamage(input);
      setDamages((prev) => [created, ...prev]);
      showToast('Kerusakan ditambahkan ke daftar aktif.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menambah kerusakan.', 'err');
    }
  }

  async function handleUpdateDamage(
    id: string,
    input: { title?: string; notes?: string; is_solved?: boolean },
  ) {
    try {
      const updated = await updateDamage(id, input);
      setDamages((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      if (input.is_solved === true) {
        showToast('Item dipindahkan ke tab Problem Solved.');
      } else if (input.is_solved === false) {
        showToast('Item dikembalikan ke daftar aktif.');
      } else {
        showToast('Data kerusakan diperbarui.');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui kerusakan.', 'err');
    }
  }

  async function handleDeleteDamage(id: string) {
    try {
      await deleteDamage(id);
      setDamages((prev) => prev.filter((d) => d.id !== id));
      showToast('Kerusakan dihapus.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus kerusakan.', 'err');
    }
  }

  async function handleSaveSparepart(input: {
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
  }) {
    try {
      const { sparepart, updatedServiceItem } = await saveSparepart(input, serviceItems);
      setSpareparts((prev) => {
        const exists = prev.some((p) => p.id === sparepart.id);
        if (exists) return prev.map((p) => (p.id === sparepart.id ? sparepart : p));
        return [sparepart, ...prev];
      });
      if (updatedServiceItem) {
        setServiceItems((prev) =>
          prev.map((s) => (s.id === updatedServiceItem.id ? updatedServiceItem : s)),
        );
        showToast(
          `Sparepart disimpan & tanggal servis ${updatedServiceItem.name} diperbarui ke ${updatedServiceItem.last_changed_at}.`,
        );
      } else {
        showToast('Riwayat sparepart disimpan.');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan sparepart.', 'err');
    }
  }

  async function handleDeleteSparepart(sp: Sparepart) {
    try {
      await deleteSparepart(sp);
      setSpareparts((prev) => prev.filter((p) => p.id !== sp.id));
      showToast('Riwayat sparepart dihapus.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus sparepart.', 'err');
    }
  }

  function handleDownloadBackup() {
    const payload = buildBackupPayload({
      serviceItems,
      expenses,
      damages,
      spareparts,
    });
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `motobi-200-evo-backup-${getTodayLocalDate()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('File backup JSON berhasil diunduh.');
  }

  async function handleLockDevice() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUnlocked(false);
  }

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#121211] font-mono-tabular text-xs text-[#8A857E]">
        [INIT] MEMERIKSA SESI PERANGKAT...
      </div>
    );
  }

  if (!unlocked) {
    return <PasscodeGate onUnlocked={() => setUnlocked(true)} />;
  }

  const navItems: { id: ActiveTab; label: string; icon: typeof Gauge; badge?: number }[] = [
    { id: 'ringkasan', label: 'Ringkasan', icon: Gauge },
    {
      id: 'servis',
      label: 'Servis',
      icon: Activity,
      badge: overdueEvaluations.length > 0 ? overdueEvaluations.length : undefined,
    },
    { id: 'pengeluaran', label: 'Pengeluaran', icon: Receipt },
    {
      id: 'kerusakan',
      label: 'Kerusakan',
      icon: Wrench,
      badge: activeDamageCount > 0 ? activeDamageCount : undefined,
    },
    { id: 'sparepart', label: 'Sparepart', icon: Package },
    { id: 'sistem', label: 'Sistem', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#121211] text-[#EAE6DF] industrial-noise pb-20 md:pb-8">
      {/* Header Plate */}
      <header className="sticky top-0 z-30 bg-[#171614]/95 border-b border-[#33302D]">
        <div className="max-w-6xl mx-auto px-3 sm:px-5 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-[3px] bg-[#0E0E0D] border border-[#363330] flex items-center justify-center text-[#E07A2E] shrink-0">
              <Gauge className="w-4 h-4" strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <h1 className="font-heading text-base sm:text-lg font-bold text-[#EAE6DF] truncate leading-none">
                BENELLI MOTOBI 200 EVO
              </h1>
              <p className="font-mono-tabular text-[10px] text-[#8A857E] mt-0.5 flex items-center gap-1.5">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#6B8E23]" />
                SYNC.AKTIF • {todayStr}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadData}
              disabled={loadingData}
              title="Muat ulang data"
              className="mech-btn mech-btn-secondary h-9 px-2.5 font-mono-tabular text-xs flex items-center gap-1.5"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin text-[#E07A2E]' : ''}`}
                strokeWidth={2}
              />
              <span className="hidden sm:inline">Sinkron</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadBackup}
              className="mech-btn mech-btn-secondary h-9 px-2.5 font-heading text-xs font-bold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-[#E07A2E]" strokeWidth={2} />
              <span>Backup</span>
            </button>
          </div>
        </div>

        {/* Desktop Nav Tabs */}
        <nav className="hidden md:block border-t border-[#2A2825] bg-[#121211]">
          <div className="max-w-6xl mx-auto px-5 flex items-center gap-1.5 py-2">
            {navItems.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`mech-btn h-9 px-3.5 font-heading text-xs font-bold flex items-center gap-1.5 ${
                    isActive ? 'mech-btn-primary active-amber-indicator' : 'mech-btn-secondary'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" strokeWidth={2} />
                  {tab.label}
                  {tab.badge !== undefined && (
                    <span
                      className={`font-mono-tabular text-[10px] px-1.5 py-0.2 rounded-[2px] ${
                        isActive ? 'bg-[#121211] text-[#EAE6DF]' : 'bg-[#0E0E0D] text-[#E07A2E]'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-3 sm:px-5 py-4 space-y-4 relative z-10">
        {toast && (
          <div
            role="status"
            className={`rounded-[3px] px-3.5 py-2.5 border font-mono-tabular text-xs flex items-center justify-between gap-2 ${
              toast.type === 'err'
                ? 'bg-[#2A1816] border-[#C04A3A] text-[#F28B7D]'
                : 'bg-[#1A2115] border-[#6B8E23] text-[#B3D866]'
            }`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-xs underline opacity-80 hover:opacity-100"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Jika bukan di tab ringkasan, tetap tampilkan banner merah jika ada item lewat jatuh tempo */}
        {activeTab !== 'ringkasan' && overdueEvaluations.length > 0 && (
          <div
            role="alert"
            className="rounded-[4px] bg-[#261614] border border-[#C04A3A] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
          >
            <span className="font-mono-tabular text-xs text-[#F28B7D]">
              [OVERDUE] {overdueEvaluations.map((o) => `${o.item.name} (${o.statusLabel})`).join(' • ')}
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('servis')}
              className="font-heading text-xs font-bold text-[#EAE6DF] underline"
            >
              LIHAT SERVIS
            </button>
          </div>
        )}

        {activeTab === 'ringkasan' && (
          <>
            <OverviewStrip
              evaluations={evaluations}
              monthlyExpenses={monthlyExpenses}
              activeDamageCount={activeDamageCount}
              onQuickReplaceToday={handleReplaceToday}
              onJumpSection={(tab) => setActiveTab(tab)}
              busyServiceId={busyServiceId}
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={() => setActiveTab('servis')}
                className="mech-btn mech-btn-secondary h-12 px-3 font-heading text-xs font-bold flex items-center justify-center gap-2"
              >
                <Activity className="w-4 h-4 text-[#E07A2E]" strokeWidth={2} />
                KELOLA SERVIS
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('pengeluaran')}
                className="mech-btn mech-btn-secondary h-12 px-3 font-heading text-xs font-bold flex items-center justify-center gap-2"
              >
                <Receipt className="w-4 h-4 text-[#E07A2E]" strokeWidth={2} />
                INPUT PENGELUARAN
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('kerusakan')}
                className="mech-btn mech-btn-secondary h-12 px-3 font-heading text-xs font-bold flex items-center justify-center gap-2"
              >
                <Wrench className="w-4 h-4 text-[#E07A2E]" strokeWidth={2} />
                TO-DO KERUSAKAN
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('sparepart')}
                className="mech-btn mech-btn-secondary h-12 px-3 font-heading text-xs font-bold flex items-center justify-center gap-2"
              >
                <Package className="w-4 h-4 text-[#E07A2E]" strokeWidth={2} />
                CATAT SPAREPART
              </button>
            </div>
          </>
        )}

        {activeTab === 'servis' && (
          <ServiceSection
            evaluations={evaluations}
            busyId={busyServiceId}
            onReplaceToday={handleReplaceToday}
            onUpdateService={handleUpdateService}
          />
        )}

        {activeTab === 'pengeluaran' && (
          <ExpensesSection
            expenses={expenses}
            onCreate={handleCreateExpense}
            onUpdate={handleUpdateExpense}
            onDelete={handleDeleteExpense}
          />
        )}

        {activeTab === 'kerusakan' && (
          <DamagesSection
            damages={damages}
            onCreate={handleCreateDamage}
            onUpdate={handleUpdateDamage}
            onDelete={handleDeleteDamage}
          />
        )}

        {activeTab === 'sparepart' && (
          <SparepartsSection
            spareparts={spareparts}
            onSave={handleSaveSparepart}
            onDelete={handleDeleteSparepart}
          />
        )}

        {activeTab === 'sistem' && (
          <SettingsPanel
            onDownloadBackup={handleDownloadBackup}
            onLockDevice={handleLockDevice}
          />
        )}
      </main>

      {/* Mobile Bottom Nav Bar */}
      <nav
        aria-label="Navigasi Utama"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#171614] border-t border-[#33302D] grid grid-cols-6 pb-[env(safe-area-inset-bottom)]"
      >
        {navItems.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative h-14 flex flex-col items-center justify-center gap-1 text-[10px] font-heading font-bold transition-colors duration-100 ${
                isActive ? 'text-[#E07A2E] bg-[#1C1B19]' : 'text-[#8A857E]'
              }`}
            >
              <Icon className="w-4 h-4" strokeWidth={2} />
              <span className="truncate max-w-full px-1">{tab.label}</span>
              {tab.badge !== undefined && (
                <span className="absolute top-1.5 right-2.5 min-w-[16px] h-4 px-1 rounded-[2px] bg-[#C04A3A] text-[#EAE6DF] font-mono-tabular text-[9px] flex items-center justify-center">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default App;
