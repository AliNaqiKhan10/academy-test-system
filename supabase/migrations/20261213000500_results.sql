-- =============================================================================
-- 0005 · Results: class lists (students) and marks per test
--
-- `students` is the class list used for results. A student record exists even
-- when the student has no login yet; linking it to a login (profile_id) lets
-- that student see their own marks. Marks are stored per test, so a phase's
-- result is the set of marks for that phase's tests in the student's class.
-- =============================================================================

create table public.students (
  id          uuid primary key default gen_random_uuid(),
  batch_id    uuid not null references public.batches (id) on delete restrict,
  full_name   text not null check (char_length(btrim(full_name)) between 1 and 120),
  roll_number text check (roll_number is null or char_length(roll_number) <= 40),
  profile_id  uuid unique references public.profiles (id) on delete set null,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create unique index students_batch_name_key on public.students (batch_id, lower(btrim(full_name)));
create index students_profile_idx on public.students (profile_id);

create trigger students_set_updated_at
  before update on public.students
  for each row execute function public.set_updated_at();

create table public.marks (
  id          uuid primary key default gen_random_uuid(),
  test_id     uuid not null references public.tests (id) on delete cascade,
  student_id  uuid not null references public.students (id) on delete cascade,
  obtained    numeric(6, 2) check (obtained is null or obtained >= 0),
  is_absent   boolean not null default false,
  updated_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint marks_value_or_absent check (
    (is_absent and obtained is null) or (not is_absent and obtained is not null)
  ),
  constraint marks_test_student_key unique (test_id, student_id)
);

create index marks_student_idx on public.marks (student_id);

create trigger marks_set_updated_at
  before update on public.marks
  for each row execute function public.set_updated_at();

-- Obtained marks may not exceed the test's total, and the student must belong
-- to the test's class (or the test must be for all classes).
create or replace function public.validate_mark()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_total integer;
  v_test_batch uuid;
  v_student_batch uuid;
begin
  select t.total_marks, t.batch_id into v_total, v_test_batch from public.tests t where t.id = new.test_id;
  select s.batch_id into v_student_batch from public.students s where s.id = new.student_id;

  if v_test_batch is not null and v_test_batch <> v_student_batch then
    raise exception 'This student is not in the class for this test' using errcode = 'P0001';
  end if;
  if new.obtained is not null and v_total is not null and new.obtained > v_total then
    raise exception 'Marks (%) cannot be more than the total (%)', new.obtained, v_total using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger marks_validate
  before insert or update on public.marks
  for each row execute function public.validate_mark();

-- Lowering a test's total below marks already entered would make results invalid.
create or replace function public.guard_total_marks()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.total_marks is distinct from old.total_marks and new.total_marks is not null and exists (
    select 1 from public.marks m where m.test_id = new.id and m.obtained > new.total_marks
  ) then
    raise exception 'Some students already have more than % marks in this test', new.total_marks using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger tests_guard_total_marks
  before update of total_marks on public.tests
  for each row execute function public.guard_total_marks();

-- ---------- Helper: the signed-in student's class-list record ---------------
create or replace function public.current_student_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.id
  from public.students s
  join public.profiles p on p.id = s.profile_id
  where p.id = auth.uid() and p.is_active and s.is_active;
$$;

revoke all on function public.current_student_id() from public, anon;
grant execute on function public.current_student_id() to authenticated;
revoke all on function public.validate_mark() from public, anon, authenticated;
revoke all on function public.guard_total_marks() from public, anon, authenticated;

-- ---------- Row Level Security ----------------------------------------------
alter table public.students enable row level security;
alter table public.marks enable row level security;

revoke all on public.students, public.marks from anon;
grant select, insert, update, delete on public.students, public.marks to authenticated;

-- Students read only their own record and their own marks; admins manage all.
create policy students_select on public.students for select to authenticated
  using (public.is_admin() or (public.is_active_user() and id = public.current_student_id()));

create policy students_admin_write on public.students for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy marks_select on public.marks for select to authenticated
  using (public.is_admin() or (public.is_active_user() and student_id = public.current_student_id()));

create policy marks_admin_write on public.marks for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- Save a whole marks grid atomically -------------------------------
-- p_entries: [{ "student_id": uuid, "test_id": uuid, "obtained": number|null, "absent": bool }]
-- An entry with no number and not absent clears that mark.
create or replace function public.save_marks(p_entries jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_entry jsonb;
  v_count integer := 0;
  v_obtained numeric;
  v_absent boolean;
begin
  if not public.is_admin() then
    raise exception 'Only admins can change marks' using errcode = '42501';
  end if;
  if jsonb_typeof(p_entries) <> 'array' or jsonb_array_length(p_entries) > 2000 then
    raise exception 'Invalid marks data' using errcode = 'P0001';
  end if;

  for v_entry in select * from jsonb_array_elements(p_entries) loop
    v_absent := coalesce((v_entry ->> 'absent')::boolean, false);
    v_obtained := case when v_absent then null else (v_entry ->> 'obtained')::numeric end;

    if not v_absent and v_obtained is null then
      delete from public.marks
      where test_id = (v_entry ->> 'test_id')::uuid and student_id = (v_entry ->> 'student_id')::uuid;
    else
      insert into public.marks (test_id, student_id, obtained, is_absent, updated_by)
      values ((v_entry ->> 'test_id')::uuid, (v_entry ->> 'student_id')::uuid, v_obtained, v_absent, auth.uid())
      on conflict (test_id, student_id) do update
        set obtained = excluded.obtained, is_absent = excluded.is_absent, updated_by = excluded.updated_by;
    end if;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke all on function public.save_marks(jsonb) from public, anon;
grant execute on function public.save_marks(jsonb) to authenticated;

-- ---------- Class position without revealing classmates' marks -------------
-- Same rule as src/lib/results.ts: absent counts 0 out of the total, subjects
-- with no entry are left out, ties share a position. Returns no row when the
-- student has nothing counted. Callers: admins, or the student themself.
create or replace function public.phase_position(p_student_id uuid, p_phase_id uuid)
returns table (class_position integer, ranked integer)
language sql
stable
security definer
set search_path = ''
as $$
  with target as (
    select s.batch_id from public.students s
    where s.id = p_student_id
      and (public.is_admin() or (public.is_active_user() and s.id = public.current_student_id()))
  ),
  scores as (
    select m.student_id,
           round(sum(coalesce(m.obtained, 0)) * 100.0 / sum(t.total_marks), 2) as percent
    from target
    join public.students s on s.batch_id = target.batch_id and s.is_active
    join public.marks m on m.student_id = s.id
    join public.tests t on t.id = m.test_id
    where t.phase_id = p_phase_id
      and (t.batch_id = target.batch_id or t.batch_id is null)
      and t.total_marks > 0
      and (m.is_absent or m.obtained is not null)
    group by m.student_id
  ),
  ranks as (
    select student_id, rank() over (order by percent desc)::integer as class_position, count(*) over ()::integer as ranked
    from scores
  )
  select class_position, ranked from ranks where student_id = p_student_id;
$$;

revoke all on function public.phase_position(uuid, uuid) from public, anon;
grant execute on function public.phase_position(uuid, uuid) to authenticated;

-- Live updates for students' results pages.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'marks'
     ) then
    alter publication supabase_realtime add table public.marks;
  end if;
end;
$$;
