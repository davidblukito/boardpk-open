-- =====================================================================
-- 0002: unggah gambar soal, dan soal yang belum pernah dikerjakan
-- didahulukan. Jalankan setelah 0001_init.sql di SQL Editor.
-- Aman dijalankan ulang. Tidak menghapus atau mengubah data yang ada.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Versi soal juga naik bila gambarnya diganti, supaya penjelasan AI
-- untuk gambar lama tidak dipakai lagi.
-- ---------------------------------------------------------------------
create or replace function public.bump_question_version()
returns trigger language plpgsql as $$
begin
  if (new.stem, new.options, new.answer, new.explanation, new.image_url)
     is distinct from (old.stem, old.options, old.answer, old.explanation, old.image_url) then
    new.version = old.version + 1;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Soal latihan: yang belum pernah dijawab pengguna ini didahulukan,
-- lalu yang paling lama tidak dikerjakan. Urutan di dalamnya acak.
-- (security invoker: tetap tunduk pada RLS)
-- ---------------------------------------------------------------------
create or replace function public.practice_questions(
  p_topics text[] default null,
  p_limit integer default 20,
  p_difficulty smallint default null
) returns setof public.questions
language sql volatile security invoker as $$
  select q.*
  from public.questions q
  left join (
    select (x ->> 'question_id')::bigint as question_id, max(coalesce(a.finished_at, a.created_at)) as last_at
    from public.attempts a cross join lateral jsonb_array_elements(a.answers) as x
    where a.user_id = (select auth.uid()) -- [SUPABASE]
      and x ->> 'chosen' is not null
    group by 1
  ) s on s.question_id = q.id
  where q.status = 'published'
    and (p_topics is null or cardinality(p_topics) = 0 or q.topic = any(p_topics))
    and (p_difficulty is null or q.difficulty = p_difficulty)
  order by s.last_at nulls first, random()
  limit least(greatest(p_limit, 1), 300);
$$;
grant execute on function public.practice_questions(text[], integer, smallint) to authenticated; -- [SUPABASE]

-- ---------------------------------------------------------------------
-- Tempat gambar soal  [SUPABASE] (dilewati bila Storage tidak ada)
-- Siapa pun yang memegang tautan bisa melihat gambar; hanya admin yang
-- bisa mengunggah. Maksimal 3 MB per gambar.
-- ---------------------------------------------------------------------
do $$
begin
  if to_regclass('storage.buckets') is null then return; end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('gambar-soal', 'gambar-soal', true, 3145728, array['image/jpeg','image/png','image/webp'])
  on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

  drop policy if exists "admin unggah gambar soal" on storage.objects;
  create policy "admin unggah gambar soal" on storage.objects for insert to authenticated
    with check (bucket_id = 'gambar-soal' and public.is_admin());
  drop policy if exists "admin lihat gambar soal" on storage.objects;
  create policy "admin lihat gambar soal" on storage.objects for select to authenticated
    using (bucket_id = 'gambar-soal' and public.is_admin());
end $$;
