-- =====================================================================
-- 0003: peran kontributor dan peninjau, usulan soal, riwayat perubahan
-- Jalankan setelah 0001 dan 0002 di SQL Editor.
-- Aman dijalankan ulang. Tidak menghapus atau mengubah soal yang ada.
--
--   user         latihan saja (semua tamu)
--   contributor  mengusulkan soal baru dan perbaikan
--   reviewer     juga menyetujui atau menolak usulan orang lain
--   admin        semuanya, termasuk mengatur peran
-- =====================================================================

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('user','contributor','reviewer','admin'));

-- ---------------------------------------------------------------------
-- Cek peran pengguna yang sedang masuk. security definer karena membaca
-- profiles; hanya menjawab tentang diri sendiri.
-- ---------------------------------------------------------------------
create or replace function public.can_contribute()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role in ('contributor','reviewer','admin')); -- [SUPABASE]
$$;
create or replace function public.can_review()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role in ('reviewer','admin')); -- [SUPABASE]
$$;

-- ---------------------------------------------------------------------
-- Usulan. data hanya berisi bagian yang diubah (atau seluruh isi untuk
-- soal baru), base berisi nilai lama bagian itu saat diusulkan.
-- ---------------------------------------------------------------------
create table if not exists public.question_proposals (
  id            bigint generated always as identity primary key,
  question_id   bigint references public.questions(id) on delete cascade, -- kosong = soal baru
  data          jsonb not null check (jsonb_typeof(data) = 'object' and length(data::text) <= 40000),
  base          jsonb,
  note          text check (length(note) <= 2000),
  status        text not null default 'pending' check (status in ('pending','approved','rejected')),
  author_id     uuid default auth.uid() references auth.users(id) on delete set null, -- [SUPABASE]
  author_name   text,
  reviewer_id   uuid references auth.users(id) on delete set null, -- [SUPABASE]
  reviewer_name text,
  review_note   text check (length(review_note) <= 2000),
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now()
);
create index if not exists question_proposals_status_idx   on public.question_proposals (status, created_at);
create index if not exists question_proposals_author_idx   on public.question_proposals (author_id, created_at desc);
create index if not exists question_proposals_question_idx on public.question_proposals (question_id);

-- Riwayat setiap perubahan soal, dari jalur mana pun (usulan, Admin, impor, SQL)
create table if not exists public.question_revisions (
  id              bigint generated always as identity primary key,
  question_id     bigint not null, -- tanpa foreign key, supaya soal yang terhapus bisa dikembalikan
  code            text not null,
  action          text not null check (action in ('insert','update','delete')),
  before          jsonb,
  after           jsonb,
  changed_by      uuid references auth.users(id) on delete set null, -- [SUPABASE]
  changed_by_name text,
  proposal_id     bigint references public.question_proposals(id) on delete set null,
  changed_at      timestamptz not null default now()
);
create index if not exists question_revisions_time_idx     on public.question_revisions (changed_at desc);
create index if not exists question_revisions_question_idx on public.question_revisions (question_id, changed_at desc);
create index if not exists question_revisions_proposal_idx on public.question_revisions (proposal_id);

-- ---------------------------------------------------------------------
-- Fungsi bantu (tidak dipanggil dari aplikasi)
-- ---------------------------------------------------------------------
-- Isi soal yang bisa diusulkan
create or replace function public.question_content(q public.questions)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('code', q.code, 'topic', q.topic, 'subtopic', q.subtopic, 'difficulty', q.difficulty, 'stem', q.stem,
    'options', q.options, 'answer', q.answer, 'explanation', q.explanation, 'source', q.source, 'tags', to_jsonb(q.tags), 'image_url', q.image_url);
$$;

-- Bagian dari d yang berbeda dari isi sekarang; kunci yang tidak dikenal dibuang
create or replace function public.question_diff(cur jsonb, d jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) from jsonb_each(d) e
  where cur ? e.key and e.value is distinct from cur -> e.key;
$$;

-- Pesan kesalahan bila isi soal tidak lengkap, atau null bila benar
create or replace function public.question_problem(d jsonb)
returns text language plpgsql immutable set search_path = '' as $$
declare k text;
begin
  foreach k in array array['topic','stem','answer'] loop
    if jsonb_typeof(d -> k) is distinct from 'string' or btrim(d ->> k) = '' then return 'Bagian "' || k || '" belum diisi.'; end if;
  end loop;
  foreach k in array array['code','subtopic','explanation','source','image_url'] loop
    if coalesce(jsonb_typeof(d -> k), 'null') not in ('string','null') then return 'Bagian "' || k || '" tidak valid.'; end if;
  end loop;
  if length(d ->> 'code') > 40 then return 'Kode soal terlalu panjang.'; end if;
  if coalesce(d ->> 'difficulty', '') not in ('1','2','3') then return 'Tingkat harus 1, 2, atau 3.'; end if;
  if d ->> 'image_url' is not null and d ->> 'image_url' !~* '^https://' then return 'Tautan gambar harus diawali https://'; end if;
  if jsonb_typeof(d -> 'tags') is distinct from 'array' then return 'Tag tidak valid.'; end if;
  if exists (select 1 from jsonb_array_elements(d -> 'tags') t where jsonb_typeof(t) <> 'string') then return 'Tag tidak valid.'; end if;
  if jsonb_typeof(d -> 'options') is distinct from 'array' then return 'Pilihan jawaban tidak valid.'; end if;
  if jsonb_array_length(d -> 'options') not between 2 and 5
     or exists (select 1 from jsonb_array_elements(d -> 'options') o
                where jsonb_typeof(o) <> 'object' or coalesce(o ->> 'key', '') !~ '^[A-E]$'
                   or jsonb_typeof(o -> 'text') is distinct from 'string' or btrim(o ->> 'text') = '')
     or (select count(distinct o ->> 'key') from jsonb_array_elements(d -> 'options') o) <> jsonb_array_length(d -> 'options')
  then return 'Pilihan jawaban harus 2 sampai 5, masing-masing dengan huruf A–E yang berbeda dan berisi teks.'; end if;
  if not exists (select 1 from jsonb_array_elements(d -> 'options') o where o ->> 'key' = d ->> 'answer') then return 'Kunci tidak cocok dengan pilihan jawaban.'; end if;
  return null;
end $$;

-- Nama untuk ditampilkan di usulan dan riwayat
create or replace function public.member_name(p_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(btrim(display_name), ''), 'Tanpa nama') from public.profiles where id = p_id;
$$;

-- ---------------------------------------------------------------------
-- Rapikan dan periksa usulan sebelum disimpan
-- ---------------------------------------------------------------------
create or replace function public.prepare_proposal()
returns trigger language plpgsql security definer set search_path = '' as $$
declare q public.questions; cur jsonb; m text;
begin
  new.author_id := auth.uid(); -- [SUPABASE]
  new.author_name := public.member_name(new.author_id);
  new.status := 'pending'; new.reviewer_id := null; new.reviewer_name := null; new.review_note := null; new.reviewed_at := null; new.created_at := now();
  if new.question_id is null then
    new.data := public.question_diff(jsonb_build_object('code',null,'topic',null,'subtopic',null,'difficulty',null,'stem',null,'options',null,'answer',null,'explanation',null,'source',null,'tags',null,'image_url',null), new.data);
    if not new.data ? 'tags' then new.data := new.data || '{"tags": []}'::jsonb; end if;
    new.base := null;
    m := public.question_problem(new.data);
    if exists (select 1 from public.questions where code = new.data ->> 'code') then m := 'Kode ' || (new.data ->> 'code') || ' sudah dipakai soal lain.'; end if;
  else
    select * into q from public.questions where id = new.question_id and (status = 'published' or public.can_review());
    if not found then raise exception 'Soal tidak ditemukan atau sudah tidak terbit.'; end if;
    cur := public.question_content(q);
    new.data := public.question_diff(cur, new.data - 'code');
    if new.data = '{}'::jsonb then raise exception 'Tidak ada yang berubah dari soal sekarang.'; end if;
    new.base := (select jsonb_object_agg(k, cur -> k) from jsonb_object_keys(new.data) k);
    m := public.question_problem(cur || new.data);
  end if;
  if m is not null then raise exception '%', m; end if;
  return new;
end $$;
drop trigger if exists question_proposals_prepare on public.question_proposals;
create trigger question_proposals_prepare before insert on public.question_proposals
  for each row execute function public.prepare_proposal();

-- ---------------------------------------------------------------------
-- Catat setiap perubahan soal
-- ---------------------------------------------------------------------
create or replace function public.log_question_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare b jsonb; a jsonb; qid bigint; c text;
begin
  if tg_op <> 'INSERT' then b := public.question_content(old) || jsonb_build_object('status', old.status); qid := old.id; c := old.code; end if;
  if tg_op <> 'DELETE' then a := public.question_content(new) || jsonb_build_object('status', new.status); qid := new.id; c := new.code; end if;
  if a is not distinct from b then return null; end if; -- misalnya impor ulang tanpa perubahan
  insert into public.question_revisions (question_id, code, action, before, after, changed_by, changed_by_name, proposal_id)
  values (qid, c, lower(tg_op), b, a, (select id from auth.users where id = auth.uid()), -- [SUPABASE]
    coalesce(public.member_name(auth.uid()), 'SQL Editor'), nullif(current_setting('app.proposal_id', true), '')::bigint);
  return null;
end $$;
drop trigger if exists questions_log on public.questions;
create trigger questions_log after insert or update or delete on public.questions
  for each row execute function public.log_question_change();

-- ---------------------------------------------------------------------
-- Peninjauan (dipanggil dari aplikasi)
-- ---------------------------------------------------------------------
-- Usulan yang masih menunggu, dikunci supaya tidak ditinjau dua orang sekaligus
create or replace function public.open_proposal(p_id bigint)
returns public.question_proposals language plpgsql security definer set search_path = '' as $$
declare p public.question_proposals;
begin
  if not public.can_review() then raise exception 'Hanya peninjau dan admin yang bisa meninjau usulan.'; end if;
  select * into p from public.question_proposals where id = p_id for update;
  if not found then raise exception 'Usulan tidak ditemukan. Mungkin sudah ditarik pengusulnya.'; end if;
  if p.status <> 'pending' then raise exception 'Usulan ini sudah ditinjau oleh %.', coalesce(p.reviewer_name, 'orang lain'); end if;
  return p;
end $$;

-- p_seen: updated_at soal yang dilihat peninjau. Bila soal berubah sesudah itu, persetujuan ditolak.
-- p_data: isi yang sudah diperbaiki peninjau (opsional). Mengembalikan kode soal.
create or replace function public.approve_proposal(p_id bigint, p_seen timestamptz default null, p_data jsonb default null, p_note text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare p public.question_proposals; q public.questions; n public.questions; cur jsonb; d jsonb; b jsonb; m text;
begin
  p := public.open_proposal(p_id);
  if p.author_id = auth.uid() and not public.is_admin() then raise exception 'Usulan sendiri harus ditinjau orang lain.'; end if; -- [SUPABASE]
  perform set_config('app.proposal_id', p_id::text, true);
  if p.question_id is null then
    d := p.data || coalesce(p_data, '{}'::jsonb);
    if coalesce(btrim(d ->> 'code'), '') = '' then d := d || jsonb_build_object('code', 'USL-' || lpad(p_id::text, 4, '0')); end if;
    m := public.question_problem(d);
    if m is not null then raise exception '%', m; end if;
    if exists (select 1 from public.questions where code = d ->> 'code') then raise exception 'Kode % sudah dipakai soal lain. Tekan "Ubah dulu" untuk menggantinya.', d ->> 'code'; end if;
    n := jsonb_populate_record(null::public.questions, d);
    insert into public.questions (code, topic, subtopic, difficulty, stem, options, answer, explanation, source, tags, image_url, status)
    values (n.code, n.topic, n.subtopic, n.difficulty, n.stem, n.options, n.answer, n.explanation, n.source, n.tags, n.image_url, 'published')
    returning * into q;
  else
    select * into q from public.questions where id = p.question_id for update;
    if q.updated_at is distinct from p_seen then raise exception 'Soal ini berubah setelah Anda membukanya. Muat ulang halaman, lalu tinjau lagi.'; end if;
    cur := public.question_content(q);
    d := public.question_diff(cur, coalesce(p_data, p.data) - 'code');
    if d = '{}'::jsonb then raise exception 'Isinya sudah sama dengan soal sekarang. Tolak saja usulan ini.'; end if;
    m := public.question_problem(cur || d);
    if m is not null then raise exception '%', m; end if;
    b := (select jsonb_object_agg(k, cur -> k) from jsonb_object_keys(d) k);
    n := jsonb_populate_record(q, d);
    update public.questions set topic = n.topic, subtopic = n.subtopic, difficulty = n.difficulty, stem = n.stem, options = n.options, answer = n.answer,
      explanation = n.explanation, source = n.source, tags = n.tags, image_url = n.image_url
    where id = q.id;
  end if;
  perform set_config('app.proposal_id', '', true);
  update public.question_proposals set status = 'approved', data = d, base = b, question_id = q.id, reviewer_id = auth.uid(), -- [SUPABASE]
    reviewer_name = public.member_name(auth.uid()), review_note = nullif(btrim(p_note), ''), reviewed_at = now()
  where id = p_id;
  return q.code;
end $$;

create or replace function public.reject_proposal(p_id bigint, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.open_proposal(p_id);
  if coalesce(btrim(p_note), '') = '' then raise exception 'Tulis alasannya supaya pengusul tahu apa yang perlu diperbaiki.'; end if;
  update public.question_proposals set status = 'rejected', reviewer_id = auth.uid(), -- [SUPABASE]
    reviewer_name = public.member_name(auth.uid()), review_note = btrim(p_note), reviewed_at = now()
  where id = p_id;
end $$;

-- ---------------------------------------------------------------------
-- Daftar akun dan peran (khusus admin; tamu tidak ikut)
-- ---------------------------------------------------------------------
create or replace function public.list_members()
returns table (id uuid, email text, display_name text, role text, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Hanya admin yang bisa melihat daftar pengguna.'; end if;
  return query
    select u.id, u.email::text, p.display_name, coalesce(p.role, 'user'), u.last_sign_in_at
    from auth.users u left join public.profiles p on p.id = u.id -- [SUPABASE]
    where u.is_anonymous is not true
    order by array_position(array['admin','reviewer','contributor','user'], coalesce(p.role, 'user')), u.email;
end $$;

create or replace function public.set_member_role(p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
declare u auth.users;
begin
  if not public.is_admin() then raise exception 'Hanya admin yang bisa mengatur peran.'; end if;
  if p_user = auth.uid() then raise exception 'Peran sendiri tidak bisa diubah. Minta admin lain.'; end if; -- [SUPABASE]
  if p_role is null or p_role not in ('user','contributor','reviewer','admin') then raise exception 'Peran tidak dikenal.'; end if;
  select * into u from auth.users where id = p_user;
  if not found then raise exception 'Pengguna tidak ditemukan.'; end if;
  if u.is_anonymous then raise exception 'Tamu tidak bisa diberi peran. Buatkan akun dengan email dulu.'; end if;
  insert into public.profiles (id, display_name, role) values (u.id, split_part(u.email, '@', 1), p_role)
  on conflict (id) do update set role = excluded.role;
end $$;

-- ---------------------------------------------------------------------
-- Row Level Security dan izin
-- ---------------------------------------------------------------------
alter table public.question_proposals enable row level security;
alter table public.question_revisions enable row level security;

drop policy if exists "lihat usulan" on public.question_proposals;
create policy "lihat usulan" on public.question_proposals for select to authenticated
  using (author_id = (select auth.uid()) or (select public.can_review()));
drop policy if exists "kirim usulan" on public.question_proposals;
create policy "kirim usulan" on public.question_proposals for insert to authenticated
  with check (author_id = (select auth.uid()) and (select public.can_contribute()));
drop policy if exists "tarik usulan" on public.question_proposals;
create policy "tarik usulan" on public.question_proposals for delete to authenticated
  using (author_id = (select auth.uid()) and status = 'pending');
drop policy if exists "admin lihat riwayat" on public.question_revisions;
create policy "admin lihat riwayat" on public.question_revisions for select to authenticated
  using ((select public.is_admin()));

-- Izin otomatis Supabase (bila menyala) dicabut dulu, lalu diberikan seperlunya.
-- Status dan hasil tinjauan hanya bisa diubah lewat fungsi di atas.
revoke all on public.question_proposals, public.question_revisions from anon, authenticated;
grant select, delete                    on public.question_proposals to authenticated;
grant insert (question_id, data, note)  on public.question_proposals to authenticated;
grant select                            on public.question_revisions to authenticated;

revoke execute on function public.question_content(public.questions), public.question_diff(jsonb, jsonb), public.question_problem(jsonb),
  public.member_name(uuid), public.prepare_proposal(), public.log_question_change(), public.open_proposal(bigint) from public, anon, authenticated;
revoke execute on function public.can_contribute(), public.can_review(), public.approve_proposal(bigint, timestamptz, jsonb, text),
  public.reject_proposal(bigint, text), public.list_members(), public.set_member_role(uuid, text) from public, anon;
grant execute on function public.can_contribute(), public.can_review(), public.approve_proposal(bigint, timestamptz, jsonb, text),
  public.reject_proposal(bigint, text), public.list_members(), public.set_member_role(uuid, text) to authenticated;

-- Kontributor boleh mengunggah gambar soal  [SUPABASE] (dilewati bila Storage tidak ada)
do $$
begin
  if to_regclass('storage.objects') is null then return; end if;
  drop policy if exists "kontributor unggah gambar soal" on storage.objects;
  create policy "kontributor unggah gambar soal" on storage.objects for insert to authenticated
    with check (bucket_id = 'gambar-soal' and (select public.can_contribute()));
  drop policy if exists "kontributor lihat gambar soal" on storage.objects;
  create policy "kontributor lihat gambar soal" on storage.objects for select to authenticated
    using (bucket_id = 'gambar-soal' and (select public.can_contribute()));
end $$;
