-- =====================================================================
-- 0005: poin kunci, tinjauan draf, cakupan bidang, dan kartu hafalan
-- Jalankan setelah 0004 di SQL Editor.
-- Aman dijalankan ulang. Tidak menghapus atau mengubah soal yang ada.
-- =====================================================================

-- Satu kalimat yang harus diingat dari soal. key_uncertain: sumbernya belum cukup untuk menentukan kunci.
alter table public.questions add column if not exists key_point text check (length(key_point) <= 500);
alter table public.questions add column if not exists key_uncertain boolean not null default false;
alter table public.materials add column if not exists tags text[] not null default '{}';

-- ---------------------------------------------------------------------
-- Catatan tinjauan, terpisah dari soal dan materi supaya tidak terbaca
-- peserta: kutipan sumber yang mendasari draf, siapa yang menyetujui, dan kapan.
-- ---------------------------------------------------------------------
create table if not exists public.content_reviews (
  kind             text not null check (kind in ('question','material')),
  item_id          bigint not null,
  quote            text check (length(quote) <= 20000),
  reason           text check (length(reason) <= 2000), -- mengapa kuncinya belum pasti, atau catatan lain dari pembuat draf
  created_at       timestamptz not null default now(),
  approved_by      uuid references auth.users(id) on delete set null, -- [SUPABASE]
  approved_by_name text,
  approved_at      timestamptz,
  rejected_by      uuid references auth.users(id) on delete set null, -- [SUPABASE]
  rejected_by_name text,
  rejected_at      timestamptz,
  reject_note      text check (length(reject_note) <= 2000),
  primary key (kind, item_id)
);
create index if not exists content_reviews_approved_idx on public.content_reviews (approved_by);
create index if not exists content_reviews_rejected_idx on public.content_reviews (rejected_by);

-- ---------------------------------------------------------------------
-- Target, daftar subtopik, dan bobot ujian per bidang. Diisi pemilik di
-- Admin > Cakupan. Bobot kosong = kisi-kisi resmi belum dimasukkan.
-- ---------------------------------------------------------------------
create table if not exists public.topic_plan (
  topic      text primary key,
  target     integer not null default 30 check (target between 1 and 10000),
  subtopics  text[] not null default '{}',
  weight     numeric(6,2) check (weight >= 0),
  source     text check (length(source) <= 500),
  updated_at timestamptz not null default now()
);
drop trigger if exists topic_plan_touch on public.topic_plan;
create trigger topic_plan_touch before update on public.topic_plan
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Jadwal kartu hafalan. Isi kartunya tidak disalin ke sini: selalu dibaca
-- dari soal dan materi yang terbit, jadi ikut hilang bila isinya ditarik.
-- card_key: q:<id soal> | m:<id materi>:<sidik fakta> | u:<id soal> (dibuat peserta)
-- ---------------------------------------------------------------------
create table if not exists public.cards (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade, -- [SUPABASE]
  card_key   text not null check (card_key ~ '^(q|u):[0-9]+$' or card_key ~ '^m:[0-9]+:[0-9a-z]+$'),
  step       smallint not null default 0 check (step between -1 and 20),
  due_at     timestamptz, -- kosong = sudah hafal, keluar dari jadwal
  updated_at timestamptz not null default now(),
  primary key (user_id, card_key)
);

-- ---------------------------------------------------------------------
-- Penjaga penerbitan
-- ---------------------------------------------------------------------
-- Draf bertanda perlu-review tidak bisa langsung masuk sebagai soal terbit,
-- dan soal yang kuncinya belum pasti tidak bisa terbit lewat jalur mana pun.
create or replace function public.guard_question_publish()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' and 'perlu-review' = any(new.tags) and new.status = 'published' then new.status := 'draft'; end if;
  if new.status <> 'published' then return new; end if;
  if new.key_uncertain then raise exception 'Kunci soal % belum pasti. Perbaiki dan pilih kuncinya sebelum diterbitkan.', new.code; end if;
  if tg_op = 'INSERT' or old.status <> 'published' then
    if not exists (select 1 from jsonb_array_elements(new.options) o where o ->> 'key' = new.answer) then
      raise exception 'Kunci soal % tidak cocok dengan pilihan jawabannya.', new.code; end if;
    new.tags := array_remove(new.tags, 'perlu-review');
  end if;
  return new;
end $$;
drop trigger if exists questions_guard on public.questions;
create trigger questions_guard before insert or update on public.questions
  for each row execute function public.guard_question_publish();

create or replace function public.guard_material_publish()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' and 'perlu-review' = any(new.tags) then new.status := 'draft'; end if;
  if new.status = 'published' then new.tags := array_remove(new.tags, 'perlu-review'); end if;
  return new;
end $$;
drop trigger if exists materials_guard on public.materials;
create trigger materials_guard before insert or update on public.materials
  for each row execute function public.guard_material_publish();

-- Siapa yang menerbitkan dan kapan, dari jalur mana pun (antrean, formulir, usulan, SQL)
create or replace function public.log_publish()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then delete from public.content_reviews where kind = tg_argv[0] and item_id = old.id; return null; end if;
  if new.status <> 'published' or (tg_op = 'UPDATE' and old.status = 'published') then return null; end if;
  insert into public.content_reviews (kind, item_id, approved_by, approved_by_name, approved_at)
  values (tg_argv[0], new.id, (select id from auth.users where id = auth.uid()), coalesce(public.member_name(auth.uid()), 'SQL Editor'), now()) -- [SUPABASE]
  on conflict (kind, item_id) do update set approved_by = excluded.approved_by, approved_by_name = excluded.approved_by_name, approved_at = excluded.approved_at,
    rejected_by = null, rejected_by_name = null, rejected_at = null, reject_note = null;
  return null;
end $$;
drop trigger if exists questions_publish_log on public.questions;
create trigger questions_publish_log after insert or update or delete on public.questions
  for each row execute function public.log_publish('question');
drop trigger if exists materials_publish_log on public.materials;
create trigger materials_publish_log after insert or update or delete on public.materials
  for each row execute function public.log_publish('material');

-- ---------------------------------------------------------------------
-- Antrean tinjauan (dipanggil dari Admin)
-- p_seen: updated_at yang dilihat admin; ditolak bila isinya berubah sesudah itu
-- ---------------------------------------------------------------------
create or replace function public.approve_draft(p_kind text, p_id bigint, p_seen timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
declare st text; at timestamptz;
begin
  if not public.is_admin() then raise exception 'Hanya admin yang bisa menyetujui draf.'; end if;
  if p_kind = 'question' then select status, updated_at into st, at from public.questions where id = p_id for update;
  elsif p_kind = 'material' then select status, updated_at into st, at from public.materials where id = p_id for update; end if;
  if st is null then raise exception 'Draf tidak ditemukan. Mungkin sudah dihapus.'; end if;
  if st <> 'draft' then raise exception 'Draf ini sudah ditinjau.'; end if;
  if at is distinct from p_seen then raise exception 'Draf ini berubah setelah Anda membukanya. Muat ulang halaman, lalu tinjau lagi.'; end if;
  if p_kind = 'question' then update public.questions set status = 'published' where id = p_id;
  else update public.materials set status = 'published' where id = p_id; end if;
end $$;

-- Ditolak = diarsipkan dengan alasan, jadi masih bisa dikembalikan
create or replace function public.reject_draft(p_kind text, p_id bigint, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare n integer := 0;
begin
  if not public.is_admin() then raise exception 'Hanya admin yang bisa menolak draf.'; end if;
  if p_kind = 'question' then update public.questions set status = 'archived' where id = p_id and status = 'draft'; get diagnostics n = row_count;
  elsif p_kind = 'material' then update public.materials set status = 'archived' where id = p_id and status = 'draft'; get diagnostics n = row_count; end if;
  if n = 0 then raise exception 'Draf ini sudah ditinjau atau dihapus.'; end if;
  insert into public.content_reviews (kind, item_id, rejected_by, rejected_by_name, rejected_at, reject_note)
  values (p_kind, p_id, auth.uid(), public.member_name(auth.uid()), now(), nullif(btrim(p_note), '')) -- [SUPABASE]
  on conflict (kind, item_id) do update set rejected_by = excluded.rejected_by, rejected_by_name = excluded.rejected_by_name, rejected_at = excluded.rejected_at, reject_note = excluded.reject_note;
end $$;

-- Jumlah soal per bidang dan subtopik (tunduk pada RLS: draf hanya terhitung untuk admin)
create or replace function public.coverage()
returns table (topic text, subtopic text, published bigint, draft bigint, reported bigint)
language sql stable security invoker set search_path = '' as $$
  select q.topic, coalesce(btrim(q.subtopic), ''), count(*) filter (where q.status = 'published'), count(*) filter (where q.status = 'draft'),
    count(*) filter (where q.status <> 'archived' and exists (select 1 from public.question_reports r where r.question_id = q.id and r.status = 'open'))
  from public.questions q group by 1, 2;
$$;

-- ---------------------------------------------------------------------
-- Fungsi usulan dari 0003, ditambah poin kunci
-- ---------------------------------------------------------------------
create or replace function public.question_content(q public.questions)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('code', q.code, 'topic', q.topic, 'subtopic', q.subtopic, 'difficulty', q.difficulty, 'stem', q.stem,
    'options', q.options, 'answer', q.answer, 'explanation', q.explanation, 'source', q.source, 'tags', to_jsonb(q.tags), 'image_url', q.image_url,
    'key_point', q.key_point);
$$;

create or replace function public.question_problem(d jsonb)
returns text language plpgsql immutable set search_path = '' as $$
declare k text;
begin
  foreach k in array array['topic','stem','answer'] loop
    if jsonb_typeof(d -> k) is distinct from 'string' or btrim(d ->> k) = '' then return 'Bagian "' || k || '" belum diisi.'; end if;
  end loop;
  foreach k in array array['code','subtopic','explanation','source','image_url','key_point'] loop
    if coalesce(jsonb_typeof(d -> k), 'null') not in ('string','null') then return 'Bagian "' || k || '" tidak valid.'; end if;
  end loop;
  if length(d ->> 'code') > 40 then return 'Kode soal terlalu panjang.'; end if;
  if length(d ->> 'key_point') > 500 then return 'Poin kunci terlalu panjang (maksimal 500 huruf).'; end if;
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

create or replace function public.prepare_proposal()
returns trigger language plpgsql security definer set search_path = '' as $$
declare q public.questions; cur jsonb; m text;
begin
  new.author_id := auth.uid(); -- [SUPABASE]
  new.author_name := public.member_name(new.author_id);
  new.status := 'pending'; new.reviewer_id := null; new.reviewer_name := null; new.review_note := null; new.reviewed_at := null; new.created_at := now();
  if new.question_id is null then
    new.data := public.question_diff(jsonb_build_object('code',null,'topic',null,'subtopic',null,'difficulty',null,'stem',null,'options',null,'answer',null,'explanation',null,'source',null,'tags',null,'image_url',null,'key_point',null), new.data);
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
    insert into public.questions (code, topic, subtopic, difficulty, stem, options, answer, explanation, source, tags, image_url, key_point, status)
    values (n.code, n.topic, n.subtopic, n.difficulty, n.stem, n.options, n.answer, n.explanation, n.source, array_remove(n.tags, 'perlu-review'), n.image_url, n.key_point, 'published')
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
      explanation = n.explanation, source = n.source, tags = n.tags, image_url = n.image_url, key_point = n.key_point
    where id = q.id;
  end if;
  perform set_config('app.proposal_id', '', true);
  update public.question_proposals set status = 'approved', data = d, base = b, question_id = q.id, reviewer_id = auth.uid(), -- [SUPABASE]
    reviewer_name = public.member_name(auth.uid()), review_note = nullif(btrim(p_note), ''), reviewed_at = now()
  where id = p_id;
  return q.code;
end $$;

-- ---------------------------------------------------------------------
-- Row Level Security dan izin
-- ---------------------------------------------------------------------
alter table public.content_reviews enable row level security;
alter table public.topic_plan      enable row level security;
alter table public.cards           enable row level security;

drop policy if exists "admin baca tinjauan" on public.content_reviews;
create policy "admin baca tinjauan" on public.content_reviews for select to authenticated using ((select public.is_admin()));
drop policy if exists "admin catat sumber draf" on public.content_reviews;
create policy "admin catat sumber draf" on public.content_reviews for insert to authenticated with check ((select public.is_admin()));

drop policy if exists "baca rencana bidang" on public.topic_plan;
create policy "baca rencana bidang" on public.topic_plan for select to authenticated using (true);
drop policy if exists "admin kelola" on public.topic_plan;
create policy "admin kelola" on public.topic_plan for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "kartu sendiri" on public.cards;
create policy "kartu sendiri" on public.cards for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Izin otomatis Supabase (bila menyala) dicabut dulu, lalu diberikan seperlunya.
-- Persetujuan dan penolakan hanya bisa dicatat lewat fungsi dan trigger di atas.
revoke all on public.content_reviews, public.topic_plan, public.cards from anon, authenticated;
grant select                                 on public.content_reviews to authenticated;
grant insert (kind, item_id, quote, reason)  on public.content_reviews to authenticated;
grant select, insert, update, delete         on public.topic_plan, public.cards to authenticated;

revoke execute on function public.question_content(public.questions), public.question_problem(jsonb), public.prepare_proposal(),
  public.guard_question_publish(), public.guard_material_publish(), public.log_publish() from public, anon, authenticated;
revoke execute on function public.approve_proposal(bigint, timestamptz, jsonb, text), public.approve_draft(text, bigint, timestamptz),
  public.reject_draft(text, bigint, text), public.coverage() from public, anon;
grant execute on function public.approve_proposal(bigint, timestamptz, jsonb, text), public.approve_draft(text, bigint, timestamptz),
  public.reject_draft(text, bigint, text), public.coverage() to authenticated;
