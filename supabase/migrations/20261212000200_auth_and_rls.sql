-- =============================================================================
-- 0002 · Auth helpers, profile trigger, Row Level Security, rate limiting
-- =============================================================================

-- ---------- Role helpers -----------------------------------------------------
-- SECURITY DEFINER so policies can read profiles without recursive RLS checks.
-- search_path is pinned to '' to prevent search-path hijacking.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin' and p.is_active
  );
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_active
  );
$$;

create or replace function public.current_batch_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.batch_id from public.profiles p
  where p.id = auth.uid() and p.is_active;
$$;

-- ---------- Auto-create a profile for every new auth user ---------------------
-- Role and batch come ONLY from app_metadata, which only the service role can
-- set. user_metadata is user-controlled and is used for the display name only.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role  public.user_role := 'student';
  v_batch uuid;
begin
  if coalesce(new.raw_app_meta_data ->> 'role', '') = 'admin' then
    v_role := 'admin';
  end if;

  begin
    v_batch := nullif(new.raw_app_meta_data ->> 'batch_id', '')::uuid;
  exception when invalid_text_representation then
    v_batch := null;
  end;

  insert into public.profiles (id, email, full_name, role, batch_id)
  values (
    new.id,
    new.email,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, ''), '@', 1)), 120),
    v_role,
    v_batch
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep profiles.email in sync when an auth email changes.
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = new.email where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.handle_user_email_change();

-- ---------- Never lock the academy out: keep at least one active admin -------
create or replace function public.ensure_an_admin_remains()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'admin' and old.is_active
     and (tg_op = 'DELETE' or new.role <> 'admin' or not new.is_active) then
    if not exists (
      select 1 from public.profiles p
      where p.id <> old.id and p.role = 'admin' and p.is_active
    ) then
      raise exception 'Cannot remove or deactivate the last active admin'
        using errcode = 'P0001';
    end if;
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists ensure_an_admin_remains on public.profiles;
create trigger ensure_an_admin_remains
  before update or delete on public.profiles
  for each row execute function public.ensure_an_admin_remains();

-- ---------- Row Level Security -----------------------------------------------
alter table public.batches          enable row level security;
alter table public.profiles         enable row level security;
alter table public.phases           enable row level security;
alter table public.subjects         enable row level security;
alter table public.tests            enable row level security;
alter table public.syllabus_topics  enable row level security;
alter table public.login_attempts   enable row level security;

-- Anonymous visitors get nothing. Signed-in users are filtered by policies.
revoke all on public.batches, public.profiles, public.phases, public.subjects,
              public.tests, public.syllabus_topics, public.login_attempts from anon;
grant select, insert, update, delete
  on public.batches, public.profiles, public.phases, public.subjects,
     public.tests, public.syllabus_topics to authenticated;
revoke all on public.login_attempts from authenticated;

-- batches: students see their own batch; admins see all.
drop policy if exists batches_select on public.batches;
create policy batches_select on public.batches for select to authenticated
  using (public.is_admin() or id = public.current_batch_id());

drop policy if exists batches_admin_write on public.batches;
create policy batches_admin_write on public.batches for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- profiles: users see themselves; admins see and manage everyone.
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_admin_write on public.profiles;
create policy profiles_admin_write on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- phases & subjects: any active user can read; only admins write.
drop policy if exists phases_select on public.phases;
create policy phases_select on public.phases for select to authenticated
  using (public.is_active_user());

drop policy if exists phases_admin_write on public.phases;
create policy phases_admin_write on public.phases for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists subjects_select on public.subjects;
create policy subjects_select on public.subjects for select to authenticated
  using (public.is_active_user());

drop policy if exists subjects_admin_write on public.subjects;
create policy subjects_admin_write on public.subjects for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- tests: students see tests for their batch (or for all batches).
drop policy if exists tests_select on public.tests;
create policy tests_select on public.tests for select to authenticated
  using (
    public.is_admin()
    or (public.is_active_user()
        and (batch_id is null or batch_id = public.current_batch_id()))
  );

drop policy if exists tests_admin_write on public.tests;
create policy tests_admin_write on public.tests for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- syllabus topics: visible when the parent test is visible (tests RLS applies).
drop policy if exists syllabus_topics_select on public.syllabus_topics;
create policy syllabus_topics_select on public.syllabus_topics for select to authenticated
  using (exists (select 1 from public.tests t where t.id = test_id));

drop policy if exists syllabus_topics_admin_write on public.syllabus_topics;
create policy syllabus_topics_admin_write on public.syllabus_topics for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- login_attempts: RLS on with no policies; only the functions below touch it.

-- ---------- Rate limiting functions (service role only) ----------------------
-- Records an attempt and returns true while the key is under the limit.
create or replace function public.check_login_rate_limit(
  p_key text,
  p_max_attempts integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  delete from public.login_attempts
  where attempted_at < now() - make_interval(secs => greatest(p_window_seconds, 60) * 4);

  select count(*) into v_count
  from public.login_attempts
  where key = p_key
    and attempted_at > now() - make_interval(secs => p_window_seconds);

  if v_count >= p_max_attempts then
    return false;
  end if;

  insert into public.login_attempts (key) values (p_key);
  return true;
end;
$$;

create or replace function public.clear_login_attempts(p_key text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.login_attempts where key = p_key;
$$;

revoke all on function public.check_login_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.clear_login_attempts(text) from public, anon, authenticated;
grant execute on function public.check_login_rate_limit(text, integer, integer) to service_role;
grant execute on function public.clear_login_attempts(text) to service_role;

-- Role helpers are safe for signed-in users to call (they only describe the caller).
revoke all on function public.is_admin() from public, anon;
revoke all on function public.is_active_user() from public, anon;
revoke all on function public.current_batch_id() from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_active_user() to authenticated;
grant execute on function public.current_batch_id() to authenticated;

-- Trigger functions are never called directly.
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.handle_user_email_change() from public, anon, authenticated;
revoke all on function public.ensure_an_admin_remains() from public, anon, authenticated;
