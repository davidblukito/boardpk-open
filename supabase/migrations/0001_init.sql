-- =====================================================================
-- Latihan Board Patologi Klinik — skema database awal
-- Postgres biasa (bisa dijalankan di Supabase, Neon, RDS, atau Postgres
-- sendiri). Bagian yang khusus Supabase hanya: tabel auth.users,
-- fungsi auth.uid(), serta peran "authenticated" dan "service_role".
-- Semuanya ditandai [SUPABASE] supaya mudah diganti saat pindah server.
-- Jalankan di Supabase: Dashboard > SQL Editor > New query > Run.
-- Aman dijalankan ulang, asalkan 0002 juga dijalankan lagi sesudahnya.
-- =====================================================================

-- gen_random_uuid() sudah bawaan Postgres 13 ke atas

-- ---------------------------------------------------------------------
-- Profil pengguna dan peran (user / admin)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade, -- [SUPABASE]
  display_name text,
  role         text not null default 'user' check (role in ('user','admin')),
  created_at   timestamptz not null default now()
);

-- Buat profil otomatis saat ada pengguna baru mendaftar  [SUPABASE]
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Cek admin, dipakai oleh kebijakan RLS
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'); -- [SUPABASE] auth.uid()
$$;

-- updated_at otomatis
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ---------------------------------------------------------------------
-- Bank soal
-- options: array JSON [{"key":"A","text":"..."}, ...] (boleh 4 atau 5 opsi)
-- code   : kode unik soal (mis. HEM-0001). Impor CSV memakai kode ini
--          untuk menimpa/memperbarui soal yang sudah ada.
-- ---------------------------------------------------------------------
create table if not exists public.questions (
  id          bigint generated always as identity primary key,
  code        text not null unique,
  topic       text not null,
  subtopic    text,
  difficulty  smallint not null default 2 check (difficulty between 1 and 3),
  stem        text not null,
  options     jsonb not null,
  answer      text not null,
  explanation text,
  source      text,
  tags        text[] not null default '{}',
  image_url   text,
  status      text not null default 'published' check (status in ('draft','published','archived')),
  version     integer not null default 1,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists questions_topic_idx  on public.questions (topic) where status = 'published';
create index if not exists questions_status_idx on public.questions (status);
drop trigger if exists questions_touch on public.questions;
create trigger questions_touch before update on public.questions
  for each row execute function public.touch_updated_at();

-- Naikkan nomor versi bila isi soal / kunci berubah (penanda soal diperbarui)
create or replace function public.bump_question_version()
returns trigger language plpgsql as $$
begin
  if (new.stem, new.options, new.answer, new.explanation)
     is distinct from (old.stem, old.options, old.answer, old.explanation) then
    new.version = old.version + 1;
  end if;
  return new;
end $$;
drop trigger if exists questions_version on public.questions;
create trigger questions_version before update on public.questions
  for each row execute function public.bump_question_version();

-- ---------------------------------------------------------------------
-- Materi belajar (isi dalam Markdown sederhana)
-- ---------------------------------------------------------------------
create table if not exists public.materials (
  id          bigint generated always as identity primary key,
  title       text not null,
  topic       text not null,
  body_md     text not null default '',
  source      text,
  sort_order  integer not null default 0,
  status      text not null default 'published' check (status in ('draft','published','archived')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
drop trigger if exists materials_touch on public.materials;
create trigger materials_touch before update on public.materials
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Tautan video (YouTube atau situs lain)
-- ---------------------------------------------------------------------
create table if not exists public.videos (
  id          bigint generated always as identity primary key,
  title       text not null,
  topic       text not null,
  url         text not null,
  channel     text,
  notes       text,
  sort_order  integer not null default 0,
  status      text not null default 'published' check (status in ('draft','published','archived')),
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Paket tryout (daftar soal tetap, seperti satu set ujian)
-- ---------------------------------------------------------------------
create table if not exists public.tryout_packages (
  id            bigint generated always as identity primary key,
  name          text not null,
  description   text,
  duration_min  integer not null default 120,
  question_ids  bigint[] not null default '{}',
  is_active     boolean not null default true,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Riwayat pengerjaan (latihan & tryout)
-- answers: [{"question_id":1,"chosen":"A","correct":true,"topic":"Hematologi"}]
-- ---------------------------------------------------------------------
create table if not exists public.attempts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade, -- [SUPABASE]
  mode         text not null check (mode in ('practice','tryout')),
  package_id   bigint references public.tryout_packages(id) on delete set null,
  title        text,
  started_at   timestamptz not null default now(),
  finished_at  timestamptz,
  duration_s   integer,
  total        integer not null default 0,
  correct      integer not null default 0,
  score        numeric(5,2),
  answers      jsonb not null default '[]',
  created_at   timestamptz not null default now()
);
create index if not exists attempts_user_idx on public.attempts (user_id, created_at desc);

-- Soal yang ditandai / disimpan
create table if not exists public.bookmarks (
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade, -- [SUPABASE]
  question_id bigint not null references public.questions(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, question_id)
);

-- Laporan soal salah / kunci diragukan (dari pengguna atau dari AI)
create table if not exists public.question_reports (
  id          bigint generated always as identity primary key,
  question_id bigint not null references public.questions(id) on delete cascade,
  user_id     uuid references auth.users(id) on delete set null, -- [SUPABASE]
  source      text not null default 'user' check (source in ('user','ai')),
  message     text not null,
  status      text not null default 'open' check (status in ('open','resolved')),
  created_at  timestamptz not null default now()
);

-- Simpanan penjelasan AI, supaya soal yang sama tidak memanggil AI lagi
create table if not exists public.ai_explanations (
  id               bigint generated always as identity primary key,
  question_id      bigint not null references public.questions(id) on delete cascade,
  question_version integer not null default 1,
  chosen           text not null,
  content          text not null,
  key_doubtful     boolean not null default false,
  provider         text,
  model            text,
  created_at       timestamptz not null default now(),
  unique (question_id, question_version, chosen)
);

-- Catatan pemakaian AI per pengguna (untuk batas harian)
create table if not exists public.ai_usage (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users(id) on delete cascade, -- [SUPABASE]
  question_id bigint,
  provider    text,
  model       text,
  tokens_in   integer,
  tokens_out  integer,
  created_at  timestamptz not null default now()
);
create index if not exists ai_usage_user_idx on public.ai_usage (user_id, created_at desc);

-- ---------------------------------------------------------------------
-- Fungsi bantu (dipanggil dari aplikasi lewat RPC)
-- ---------------------------------------------------------------------
-- Ringkasan jumlah soal per topik
create or replace function public.topic_summary()
returns table (topic text, total bigint)
language sql stable security invoker as $$
  select q.topic, count(*) from public.questions q
  where q.status = 'published'
  group by q.topic order by q.topic;
$$;

-- Ambil soal acak per topik (security invoker: tetap tunduk pada RLS)
create or replace function public.random_questions(
  p_topics text[] default null,
  p_limit integer default 20,
  p_difficulty smallint default null
) returns setof public.questions
language sql volatile security invoker as $$
  select * from public.questions q
  where q.status = 'published'
    and (p_topics is null or cardinality(p_topics) = 0 or q.topic = any(p_topics))
    and (p_difficulty is null or q.difficulty = p_difficulty)
  order by random()
  limit least(greatest(p_limit, 1), 300);
$$;

-- ---------------------------------------------------------------------
-- Row Level Security
-- Isi soal/materi hanya bisa dibaca pengguna yang sudah masuk (login),
-- karena isinya bisa berasal dari buku atau bank soal berhak cipta.
-- Mengubah isi hanya untuk admin.
-- ---------------------------------------------------------------------
alter table public.profiles          enable row level security;
alter table public.questions         enable row level security;
alter table public.materials         enable row level security;
alter table public.videos            enable row level security;
alter table public.tryout_packages   enable row level security;
alter table public.attempts          enable row level security;
alter table public.bookmarks         enable row level security;
alter table public.question_reports  enable row level security;
alter table public.ai_explanations   enable row level security;
alter table public.ai_usage          enable row level security;

-- profiles
drop policy if exists "profil sendiri" on public.profiles;
create policy "profil sendiri" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
drop policy if exists "admin ubah profil" on public.profiles;
create policy "admin ubah profil" on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- konten: questions, materials, videos, tryout_packages
do $$
declare t text;
begin
  foreach t in array array['questions','materials','videos'] loop
    execute format('drop policy if exists "baca konten" on public.%I', t);
    execute format($p$create policy "baca konten" on public.%I for select to authenticated
                     using (status = 'published' or public.is_admin())$p$, t);
    execute format('drop policy if exists "admin kelola" on public.%I', t);
    execute format($p$create policy "admin kelola" on public.%I for all to authenticated
                     using (public.is_admin()) with check (public.is_admin())$p$, t);
  end loop;
end $$;

drop policy if exists "baca paket" on public.tryout_packages;
create policy "baca paket" on public.tryout_packages for select to authenticated
  using (is_active or public.is_admin());
drop policy if exists "admin kelola" on public.tryout_packages;
create policy "admin kelola" on public.tryout_packages for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- attempts & bookmarks: milik sendiri
drop policy if exists "attempt sendiri" on public.attempts;
create policy "attempt sendiri" on public.attempts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "admin lihat attempt" on public.attempts;
create policy "admin lihat attempt" on public.attempts for select to authenticated
  using (public.is_admin());

drop policy if exists "bookmark sendiri" on public.bookmarks;
create policy "bookmark sendiri" on public.bookmarks for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- laporan soal
drop policy if exists "kirim laporan" on public.question_reports;
create policy "kirim laporan" on public.question_reports for insert to authenticated
  with check (user_id = auth.uid() and source = 'user');
drop policy if exists "lihat laporan" on public.question_reports;
create policy "lihat laporan" on public.question_reports for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists "admin kelola laporan" on public.question_reports;
create policy "admin kelola laporan" on public.question_reports for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- penjelasan AI: boleh dibaca semua pengguna; hanya fungsi server (service role) yang menulis
drop policy if exists "baca penjelasan ai" on public.ai_explanations;
create policy "baca penjelasan ai" on public.ai_explanations for select to authenticated using (true);
drop policy if exists "admin hapus penjelasan ai" on public.ai_explanations;
create policy "admin hapus penjelasan ai" on public.ai_explanations for delete to authenticated
  using (public.is_admin());

drop policy if exists "pemakaian ai sendiri" on public.ai_usage;
create policy "pemakaian ai sendiri" on public.ai_usage for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------
-- Izin akses tabel dan fungsi  [SUPABASE]
-- Proyek Supabase baru tidak lagi memberi izin ini secara otomatis,
-- jadi ditulis di sini. Izin menentukan tabel mana yang bisa dijangkau;
-- baris mana yang boleh dibaca atau diubah tetap diatur RLS di atas.
--   authenticated : semua pengguna aplikasi, termasuk tamu dan admin
--   service_role  : fungsi server untuk penjelasan AI (secret key)
--   anon          : sengaja tidak diberi izin; isi soal butuh sesi
-- Tabel baru yang Anda buat nanti juga perlu grant dan RLS sendiri.
-- ---------------------------------------------------------------------
grant select, update                 on public.profiles         to authenticated;
grant select, insert, update, delete on public.questions, public.materials, public.videos, public.tryout_packages to authenticated;
grant select, insert, update, delete on public.attempts, public.bookmarks to authenticated;
grant select, insert, update         on public.question_reports to authenticated;
grant select, delete                 on public.ai_explanations  to authenticated;
grant select                         on public.ai_usage         to authenticated;

grant select                         on public.questions        to service_role;
grant select, insert                 on public.question_reports to service_role;
grant select, insert, update         on public.ai_explanations  to service_role;
grant select, insert, update, delete on public.ai_usage         to service_role;

grant execute on function public.is_admin(), public.topic_summary(), public.random_questions(text[], integer, smallint) to authenticated;

-- =====================================================================
-- Setelah Anda mendaftar di aplikasi, jadikan akun Anda admin dengan:
--   update public.profiles set role = 'admin'
--   where id = (select id from auth.users where email = 'EMAIL_ANDA');
-- =====================================================================
