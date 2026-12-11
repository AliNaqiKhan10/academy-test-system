-- =============================================================================
-- 0001 · Core schema: batches, profiles, phases, subjects, tests, syllabus topics
-- =============================================================================

-- ---------- Types ------------------------------------------------------------
do $$ begin
  create type public.user_role as enum ('student', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.test_manual_status as enum ('done', 'cancelled', 'postponed');
exception when duplicate_object then null; end $$;

-- ---------- Helpers ----------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------- Batches (classes) ------------------------------------------------
create table if not exists public.batches (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 80),
  description text check (char_length(description) <= 500),
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint batches_name_key unique (name)
);

-- ---------- Profiles (one per auth user) -------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '' check (char_length(full_name) <= 120),
  email       text,
  role        public.user_role not null default 'student',
  batch_id    uuid references public.batches (id) on delete set null,
  roll_number text check (char_length(roll_number) <= 40),
  phone       text check (char_length(phone) <= 30),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists profiles_batch_id_idx on public.profiles (batch_id);
create index if not exists profiles_role_idx on public.profiles (role);
create index if not exists profiles_email_idx on public.profiles (lower(email));

-- ---------- Phases -----------------------------------------------------------
create table if not exists public.phases (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 80),
  code        text check (char_length(code) <= 20),
  description text check (char_length(description) <= 500),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint phases_name_key unique (name)
);
create index if not exists phases_sort_idx on public.phases (sort_order);

-- ---------- Subjects ---------------------------------------------------------
create table if not exists public.subjects (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 80),
  code        text check (char_length(code) <= 20),
  color       text not null default '#64748b' check (color ~ '^#[0-9a-fA-F]{6}$'),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint subjects_name_key unique (name)
);

-- ---------- Tests ------------------------------------------------------------
create table if not exists public.tests (
  id               uuid primary key default gen_random_uuid(),
  phase_id         uuid not null references public.phases (id) on delete restrict,
  subject_id       uuid not null references public.subjects (id) on delete restrict,
  -- null batch_id = the test applies to every batch
  batch_id         uuid references public.batches (id) on delete restrict,
  title            text check (char_length(title) <= 150),
  test_date        date not null,
  start_time       time,
  duration_minutes integer check (duration_minutes between 1 and 600),
  total_marks      integer check (total_marks between 1 and 1000),
  instructions     text check (char_length(instructions) <= 2000),
  -- null = status is computed from date/time; otherwise an admin override
  manual_status    public.test_manual_status,
  status_note      text check (char_length(status_note) <= 300),
  created_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists tests_date_idx on public.tests (test_date);
create index if not exists tests_batch_date_idx on public.tests (batch_id, test_date);
create index if not exists tests_phase_idx on public.tests (phase_id);
create index if not exists tests_subject_idx on public.tests (subject_id);

-- ---------- Syllabus topics --------------------------------------------------
create table if not exists public.syllabus_topics (
  id          uuid primary key default gen_random_uuid(),
  test_id     uuid not null references public.tests (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 500),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists syllabus_topics_test_idx on public.syllabus_topics (test_id, sort_order);

-- ---------- Login rate limiting ---------------------------------------------
-- Keys are SHA-256 hashes computed by the server; no raw emails or IPs stored.
create table if not exists public.login_attempts (
  id           bigint generated always as identity primary key,
  key          text not null,
  attempted_at timestamptz not null default now()
);
create index if not exists login_attempts_key_time_idx on public.login_attempts (key, attempted_at);

-- ---------- updated_at triggers ----------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['batches', 'profiles', 'phases', 'subjects', 'tests'] loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format(
      'create trigger set_updated_at before update on public.%I
       for each row execute function public.set_updated_at()', t);
  end loop;
end $$;
