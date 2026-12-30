-- =====================================================================
-- 0004: kirim soal dari teks dan foto, dan materi berupa tautan
-- Jalankan setelah 0003 di SQL Editor.
-- Aman dijalankan ulang. Tidak menghapus atau mengubah data yang ada.
-- =====================================================================

-- Materi bisa berupa tautan (Google Drive, YouTube, situs lain), jadi filenya
-- tidak memakan tempat di sini. Isi tulisannya boleh kosong.
alter table public.materials add column if not exists url text check (url ~* '^https://' and length(url) <= 2000);

-- ---------------------------------------------------------------------
-- Bahan asli (foto atau teks) menempel pada usulan, supaya peninjau bisa
-- mencocokkan. Hanya pengirim dan peninjau yang bisa melihatnya.
-- ---------------------------------------------------------------------

alter table public.question_proposals add column if not exists material_path text; -- foto di tempat file "bahan-usulan"
alter table public.question_proposals add column if not exists material_text text; -- potongan teks asli

alter table public.question_proposals drop constraint if exists question_proposals_material_check;
alter table public.question_proposals add constraint question_proposals_material_check check (
  length(material_text) <= 20000
  -- foto harus dari folder pengirim sendiri
  and material_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
  and split_part(material_path, '/', 1) = author_id::text
);
create index if not exists question_proposals_material_idx on public.question_proposals (material_path) where material_path is not null;

grant insert (material_path, material_text) on public.question_proposals to authenticated;

-- ---------------------------------------------------------------------
-- Catatan pembacaan AI per pengguna, untuk batas harian. Terpisah dari
-- ai_usage, jadi tidak mengurangi jatah penjelasan AI.
-- Hanya dibaca dan ditulis fungsi server (secret key).
-- ---------------------------------------------------------------------
create table if not exists public.ai_extracts (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users(id) on delete cascade, -- [SUPABASE]
  kind        text not null check (kind in ('text','photo')),
  provider    text,
  model       text,
  tokens_in   integer,
  tokens_out  integer,
  created_at  timestamptz not null default now()
);
create index if not exists ai_extracts_user_idx on public.ai_extracts (user_id, created_at desc);
create index if not exists ai_extracts_time_idx on public.ai_extracts (created_at desc);
alter table public.ai_extracts enable row level security;
revoke all on public.ai_extracts from anon, authenticated;
grant select, insert, update, delete on public.ai_extracts to service_role;

-- ---------------------------------------------------------------------
-- Tempat foto bahan  [SUPABASE] (dilewati bila Storage tidak ada)
-- Tertutup: dibuka lewat tautan sementara. Nama file: <id pengguna>/<acak>.jpg
-- ---------------------------------------------------------------------
do $$
begin
  if to_regclass('storage.buckets') is null then return; end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('bahan-usulan', 'bahan-usulan', false, 4194304, array['image/jpeg'])
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

  drop policy if exists "kontributor unggah bahan" on storage.objects;
  create policy "kontributor unggah bahan" on storage.objects for insert to authenticated
    with check (bucket_id = 'bahan-usulan' and split_part(name, '/', 1) = (select auth.uid())::text and (select public.can_contribute()));

  drop policy if exists "pengirim dan peninjau lihat bahan" on storage.objects;
  create policy "pengirim dan peninjau lihat bahan" on storage.objects for select to authenticated
    using (bucket_id = 'bahan-usulan' and (split_part(name, '/', 1) = (select auth.uid())::text or (select public.can_review())));

  -- Foto dihapus aplikasi setelah semua soal darinya selesai ditinjau atau ditarik, supaya tempat
  -- penyimpanan tidak penuh. Selama masih ada yang menunggu, foto tidak bisa dihapus.
  drop policy if exists "hapus bahan" on storage.objects;
  create policy "hapus bahan" on storage.objects for delete to authenticated
    using (bucket_id = 'bahan-usulan'
      and (split_part(name, '/', 1) = (select auth.uid())::text or (select public.can_review()))
      and not exists (select 1 from public.question_proposals p where p.material_path = objects.name and p.status = 'pending'));
end $$;
