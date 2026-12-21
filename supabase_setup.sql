-- ==========================================
-- SCRIPT SETUP DATABASE SUPABASE (TO DO LIST) - VERSI AMAN (AUTHENTICATED RLS)
-- ==========================================
-- Langkah Aktivasi:
-- 1. Buka Supabase Dashboard -> Authentication -> Users -> Klik "Add user"
--    dan buat 1 akun pribadi (Email + Password) untuk login di Laptop & HP.
-- 2. Buka Supabase Dashboard -> SQL Editor -> Tempel script ini -> Klik "Run".
-- 3. Di aplikasi To Do List, klik indikator "☁️ Cloud" di pojok kanan atas
--    lalu login dengan Email & Password tersebut.
-- ==========================================

-- 1. Buat tabel penyimpanan data aplikasi
create table if not exists public.app_state (
  key text primary key,
  data jsonb not null,
  updated_at timestamptz default now()
);

-- 2. Aktifkan Row Level Security (RLS) & batasi HANYA untuk user yang sudah login
alter table public.app_state enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.app_state to authenticated;

-- Hapus policy lama yang terbuka untuk publik
drop policy if exists "Public Access app_state" on public.app_state;
drop policy if exists "Authenticated Access app_state" on public.app_state;

-- Policy aman: hanya user terautentikasi (login via Supabase Auth) yang bisa baca/tulis
create policy "Authenticated Access app_state"
  on public.app_state
  for all
  to authenticated
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- 3. Aktifkan Realtime agar perubahan di HP / Laptop langsung sinkron seketika
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'app_state'
  ) then
    alter publication supabase_realtime add table public.app_state;
  end if;
exception when others then
  null;
end $$;
