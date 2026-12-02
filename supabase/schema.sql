-- ============================================================================
-- BENELLI MOTOBI 200 EVO // SKEMA DATABASE & ATURAN AKSES (SUPABASE)
-- Jalankan seluruh skrip ini di Supabase -> SQL Editor -> New Query
-- ============================================================================

-- 1. Helper trigger untuk memperbarui kolom updated_at otomatis
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. Tabel Servis Berkala (6 komponen utama, mulai dengan last_changed_at = NULL)
create table if not exists public.service_items (
  id text primary key,
  name text not null,
  sort_order integer not null,
  last_changed_at date,
  interval_months integer not null check (interval_months > 0 and interval_months <= 120),
  notified_warning_due date,
  notified_overdue_due date,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_service_items_updated_at on public.service_items;
create trigger trg_service_items_updated_at
  before update on public.service_items
  for each row execute function public.set_updated_at();

-- Inisialisasi 6 item servis default (TANPA tanggal / data contoh)
insert into public.service_items (id, name, sort_order, last_changed_at, interval_months)
values
  ('oli',    'Oli',    1, null, 3),
  ('rem',    'Rem',    2, null, 6),
  ('rantai', 'Rantai', 3, null, 6),
  ('gir',    'Gir',    4, null, 24),
  ('ban',    'Ban',    5, null, 24),
  ('aki',    'Aki',    6, null, 24)
on conflict (id) do nothing;

-- 3. Tabel Pengeluaran
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('bensin', 'servis & sparepart', 'pajak/STNK')),
  amount bigint not null check (amount >= 0),
  date date not null,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_expenses_date on public.expenses (date desc);

drop trigger if exists trg_expenses_updated_at on public.expenses;
create trigger trg_expenses_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

-- 4. Tabel Kerusakan (To-do Perbaikan & Problem Solved)
create table if not exists public.damages (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  notes text not null default '',
  is_solved boolean not null default false,
  solved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_damages_solved_created on public.damages (is_solved, created_at desc);

drop trigger if exists trg_damages_updated_at on public.damages;
create trigger trg_damages_updated_at
  before update on public.damages
  for each row execute function public.set_updated_at();

-- 5. Tabel Riwayat Sparepart
create table if not exists public.spareparts (
  id uuid primary key default gen_random_uuid(),
  service_item_id text references public.service_items(id) on delete set null,
  item_name text not null,
  replaced_at date not null,
  cost bigint not null default 0 check (cost >= 0),
  shop_name text not null default '',
  notes text not null default '',
  receipt_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_spareparts_replaced_at on public.spareparts (replaced_at desc);

drop trigger if exists trg_spareparts_updated_at on public.spareparts;
create trigger trg_spareparts_updated_at
  before update on public.spareparts
  for each row execute function public.set_updated_at();

-- 6. Tabel Langganan Web Push (perangkat HP & Laptop)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_push_subscriptions_updated_at on public.push_subscriptions;
create trigger trg_push_subscriptions_updated_at
  before update on public.push_subscriptions
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 7. ROW LEVEL SECURITY (RLS) - KUNCI DATA AGAR TIDAK TERBUKA UNTUK PUBLIK
-- Catatan: Pastikan "Allow new users to sign up" DIMATIKAN di Authentication ->
-- Providers -> Email, dan hanya ada 1 akun pemilik yang dibuat manual.
-- ============================================================================

alter table public.service_items enable row level security;
alter table public.expenses enable row level security;
alter table public.damages enable row level security;
alter table public.spareparts enable row level security;
alter table public.push_subscriptions enable row level security;

-- Hapus policy lama jika ada (agar idempoten saat dijalankan ulang)
drop policy if exists "owner_only_service_items" on public.service_items;
drop policy if exists "owner_only_expenses" on public.expenses;
drop policy if exists "owner_only_damages" on public.damages;
drop policy if exists "owner_only_spareparts" on public.spareparts;
drop policy if exists "owner_only_push_subscriptions" on public.push_subscriptions;

create policy "owner_only_service_items"
  on public.service_items
  for all
  to authenticated
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create policy "owner_only_expenses"
  on public.expenses
  for all
  to authenticated
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create policy "owner_only_damages"
  on public.damages
  for all
  to authenticated
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create policy "owner_only_spareparts"
  on public.spareparts
  for all
  to authenticated
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create policy "owner_only_push_subscriptions"
  on public.push_subscriptions
  for all
  to authenticated
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- ============================================================================
-- 8. SUPABASE STORAGE (BUCKET PRIVAT UNTUK FOTO NOTA)
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'receipts',
  'receipts',
  false,
  5242880, -- Maks 5 MB per file
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic'];

drop policy if exists "owner_receipts_select" on storage.objects;
drop policy if exists "owner_receipts_insert" on storage.objects;
drop policy if exists "owner_receipts_update" on storage.objects;
drop policy if exists "owner_receipts_delete" on storage.objects;

create policy "owner_receipts_select"
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'receipts' and auth.role() = 'authenticated');

create policy "owner_receipts_insert"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'receipts' and auth.role() = 'authenticated');

create policy "owner_receipts_update"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'receipts' and auth.role() = 'authenticated')
  with check (bucket_id = 'receipts' and auth.role() = 'authenticated');

create policy "owner_receipts_delete"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'receipts' and auth.role() = 'authenticated');

-- ============================================================================
-- 9. REALTIME SYNC LAPTOP <-> HP
-- ============================================================================

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'service_items'
  ) then
    alter publication supabase_realtime add table public.service_items;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'expenses'
  ) then
    alter publication supabase_realtime add table public.expenses;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'damages'
  ) then
    alter publication supabase_realtime add table public.damages;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'spareparts'
  ) then
    alter publication supabase_realtime add table public.spareparts;
  end if;
end $$;
