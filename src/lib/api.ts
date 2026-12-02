import {
  DEFAULT_SERVICE_ITEMS,
  getTodayLocalDate,
  inferServiceItemId,
  shouldUpdateLastChangedDate,
} from './business';
import { compressReceiptImage } from './image';
import { supabase } from './supabase';
import type {
  DamageItem,
  Expense,
  ExpenseCategory,
  ServiceItem,
  ServiceItemId,
  Sparepart,
} from '../types';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Konfigurasi Supabase belum diisi di file .env');
  }
  return supabase;
}

export async function fetchAllGarageData(): Promise<{
  serviceItems: ServiceItem[];
  expenses: Expense[];
  damages: DamageItem[];
  spareparts: Sparepart[];
}> {
  const client = requireSupabase();

  const [servicesRes, expensesRes, damagesRes, sparepartsRes] = await Promise.all([
    client.from('service_items').select('*').order('sort_order', { ascending: true }),
    client.from('expenses').select('*').order('date', { ascending: false }).order('created_at', { ascending: false }),
    client.from('damages').select('*').order('created_at', { ascending: false }),
    client.from('spareparts').select('*').order('replaced_at', { ascending: false }).order('created_at', { ascending: false }),
  ]);

  if (servicesRes.error) throw servicesRes.error;
  if (expensesRes.error) throw expensesRes.error;
  if (damagesRes.error) throw damagesRes.error;
  if (sparepartsRes.error) throw sparepartsRes.error;

  let serviceItems = (servicesRes.data ?? []) as ServiceItem[];

  // Jika database baru dibuat tanpa baris default, sisipkan 6 item default tanpa tanggal contoh.
  if (serviceItems.length === 0) {
    const { data: inserted, error: insertErr } = await client
      .from('service_items')
      .upsert(DEFAULT_SERVICE_ITEMS, { onConflict: 'id' })
      .select('*')
      .order('sort_order', { ascending: true });
    if (insertErr) throw insertErr;
    serviceItems = (inserted ?? DEFAULT_SERVICE_ITEMS) as ServiceItem[];
  }

  return {
    serviceItems,
    expenses: (expensesRes.data ?? []) as Expense[],
    damages: (damagesRes.data ?? []) as DamageItem[],
    spareparts: (sparepartsRes.data ?? []) as Sparepart[],
  };
}

export async function updateServiceItem(
  id: ServiceItemId,
  patch: { last_changed_at?: string | null; interval_months?: number },
): Promise<ServiceItem> {
  const client = requireSupabase();
  const payload: Record<string, unknown> = { ...patch };
  if ('last_changed_at' in patch) {
    payload.notified_warning_due = null;
    payload.notified_overdue_due = null;
  }
  if ('interval_months' in patch) {
    payload.notified_warning_due = null;
    payload.notified_overdue_due = null;
  }

  const { data, error } = await client
    .from('service_items')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw error;
  return data as ServiceItem;
}

/**
 * Tombol "Diganti hari ini":
 * 1. Mengisi tanggal terakhir ganti = hari ini
 * 2. Menambah riwayat sparepart untuk item tersebut
 * (Biaya sparepart TIDAK otomatis masuk pengeluaran)
 */
export async function markServiceReplacedToday(item: ServiceItem): Promise<{
  serviceItem: ServiceItem;
  sparepart: Sparepart;
}> {
  const client = requireSupabase();
  const today = getTodayLocalDate();

  const updatedService = await updateServiceItem(item.id, { last_changed_at: today });

  const { data: sparepartData, error: spError } = await client
    .from('spareparts')
    .insert({
      service_item_id: item.id,
      item_name: item.name,
      replaced_at: today,
      cost: 0,
      shop_name: '',
      notes: 'Dicatat via tombol Diganti hari ini',
      receipt_path: null,
    })
    .select('*')
    .single();

  if (spError) throw spError;

  return {
    serviceItem: updatedService,
    sparepart: sparepartData as Sparepart,
  };
}

// --- PENGELUARAN ---

export async function createExpense(input: {
  category: ExpenseCategory;
  amount: number;
  date: string;
  notes: string;
}): Promise<Expense> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('expenses')
    .insert({
      category: input.category,
      amount: Math.max(0, Math.round(input.amount)),
      date: input.date,
      notes: input.notes.trim(),
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as Expense;
}

export async function updateExpense(
  id: string,
  input: {
    category: ExpenseCategory;
    amount: number;
    date: string;
    notes: string;
  },
): Promise<Expense> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('expenses')
    .update({
      category: input.category,
      amount: Math.max(0, Math.round(input.amount)),
      date: input.date,
      notes: input.notes.trim(),
    })
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data as Expense;
}

export async function deleteExpense(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('expenses').delete().eq('id', id);
  if (error) throw error;
}

// --- KERUSAKAN ---

export async function createDamage(input: {
  title: string;
  notes: string;
}): Promise<DamageItem> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('damages')
    .insert({
      title: input.title.trim(),
      notes: input.notes.trim(),
      is_solved: false,
      solved_at: null,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as DamageItem;
}

export async function updateDamage(
  id: string,
  input: {
    title?: string;
    notes?: string;
    is_solved?: boolean;
  },
): Promise<DamageItem> {
  const client = requireSupabase();
  const payload: Record<string, unknown> = {};
  if (input.title !== undefined) payload.title = input.title.trim();
  if (input.notes !== undefined) payload.notes = input.notes.trim();
  if (input.is_solved !== undefined) {
    payload.is_solved = input.is_solved;
    payload.solved_at = input.is_solved ? new Date().toISOString() : null;
  }

  const { data, error } = await client
    .from('damages')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data as DamageItem;
}

export async function deleteDamage(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('damages').delete().eq('id', id);
  if (error) throw error;
}

// --- SPAREPART & FOTO NOTA ---

async function uploadReceiptFile(file: File): Promise<string> {
  const client = requireSupabase();
  const processedBlob = await compressReceiptImage(file);
  const ext = processedBlob.type === 'image/png' ? 'png' : 'jpg';
  const fileName = `${crypto.randomUUID()}.${ext}`;
  const path = `nota/${fileName}`;

  const { error } = await client.storage.from('receipts').upload(path, processedBlob, {
    contentType: processedBlob.type || 'image/jpeg',
    upsert: false,
  });

  if (error) throw error;
  return path;
}

export async function deleteReceiptFile(path: string | null): Promise<void> {
  if (!path) return;
  const client = requireSupabase();
  const { error } = await client.storage.from('receipts').remove([path]);
  if (error) {
    console.warn('Gagal menghapus file nota lama:', error.message);
  }
}

export async function getReceiptSignedUrl(path: string): Promise<string> {
  const client = requireSupabase();
  const { data, error } = await client.storage.from('receipts').createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) {
    throw error ?? new Error('Gagal membuat tautan foto nota');
  }
  return data.signedUrl;
}

/**
 * Mencatat atau mengedit sparepart.
 * Aturan bisnis: memperbarui last_changed_at di service_items HANYA jika tanggal ganti lebih baru
 * dari yang tersimpan. Biaya sparepart TIDAK otomatis masuk ke pengeluaran.
 */
export async function saveSparepart(
  input: {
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
  },
  currentServiceItems: ServiceItem[],
): Promise<{
  sparepart: Sparepart;
  updatedServiceItem: ServiceItem | null;
}> {
  const client = requireSupabase();
  const resolvedServiceId = inferServiceItemId(input.service_item_id, input.item_name);

  let receiptPath = input.existingReceiptPath ?? null;
  if (input.receiptFile) {
    const newPath = await uploadReceiptFile(input.receiptFile);
    if (receiptPath) {
      await deleteReceiptFile(receiptPath);
    }
    receiptPath = newPath;
  } else if (input.removeExistingReceipt && receiptPath) {
    await deleteReceiptFile(receiptPath);
    receiptPath = null;
  }

  const rowPayload = {
    service_item_id: resolvedServiceId,
    item_name: input.item_name.trim(),
    replaced_at: input.replaced_at,
    cost: Math.max(0, Math.round(input.cost)),
    shop_name: input.shop_name.trim(),
    notes: input.notes.trim(),
    receipt_path: receiptPath,
  };

  let sparepart: Sparepart;
  if (input.id) {
    const { data, error } = await client
      .from('spareparts')
      .update(rowPayload)
      .eq('id', input.id)
      .select('*')
      .single();
    if (error) throw error;
    sparepart = data as Sparepart;
  } else {
    const { data, error } = await client
      .from('spareparts')
      .insert(rowPayload)
      .select('*')
      .single();
    if (error) throw error;
    sparepart = data as Sparepart;
  }

  let updatedServiceItem: ServiceItem | null = null;
  if (resolvedServiceId) {
    const targetService = currentServiceItems.find((s) => s.id === resolvedServiceId);
    if (targetService && shouldUpdateLastChangedDate(targetService.last_changed_at, input.replaced_at)) {
      updatedServiceItem = await updateServiceItem(resolvedServiceId, {
        last_changed_at: input.replaced_at,
      });
    }
  }

  return { sparepart, updatedServiceItem };
}

export async function deleteSparepart(sparepart: Sparepart): Promise<void> {
  const client = requireSupabase();
  if (sparepart.receipt_path) {
    await deleteReceiptFile(sparepart.receipt_path);
  }
  const { error } = await client.from('spareparts').delete().eq('id', sparepart.id);
  if (error) throw error;
}

// --- WEB PUSH SUBSCRIPTION ---

export async function upsertPushSubscription(sub: PushSubscription): Promise<void> {
  const client = requireSupabase();
  const json = sub.toJSON();
  const endpoint = json.endpoint;
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!endpoint || !p256dh || !auth) {
    throw new Error('Data langganan push tidak lengkap dari browser.');
  }

  const { error } = await client.from('push_subscriptions').upsert(
    {
      endpoint,
      p256dh,
      auth,
      user_agent: navigator.userAgent.slice(0, 220),
    },
    { onConflict: 'endpoint' },
  );
  if (error) throw error;
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('push_subscriptions').delete().eq('endpoint', endpoint);
  if (error) throw error;
}
