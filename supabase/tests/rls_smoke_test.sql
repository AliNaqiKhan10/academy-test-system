-- =============================================================================
-- Optional: RLS smoke test to run in the Supabase SQL editor AFTER the
-- migrations and seed. It creates throwaway users inside a transaction,
-- checks what a student can see and change, then ROLLS BACK everything.
-- Expected output: "RLS smoke test passed". Any failure raises an error.
-- =============================================================================
begin;

do $$
declare
  v_class9  uuid := (select id from public.batches where name = 'Class 9');
  v_class10 uuid := (select id from public.batches where name = 'Class 10');
  v_student uuid := gen_random_uuid();
  v_n       integer;
begin
  if v_class9 is null or v_class10 is null then
    raise exception 'Run supabase/seed.sql first';
  end if;

  insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (v_student, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          'rls-smoke-' || v_student || '@example.invalid',
          jsonb_build_object('batch_id', v_class9), '{"full_name":"RLS Smoke"}', now(), now());

  perform set_config('request.jwt.claims', json_build_object('sub', v_student, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into v_n from public.tests where batch_id = v_class10;
  if v_n <> 0 then raise exception 'FAIL: student can see % Class 10 tests', v_n; end if;

  select count(*) into v_n from public.tests where batch_id = v_class9;
  if v_n = 0 then raise exception 'FAIL: student cannot see own Class 9 tests'; end if;

  update public.tests set total_marks = 1;
  get diagnostics v_n = row_count;
  if v_n <> 0 then raise exception 'FAIL: student updated % tests', v_n; end if;

  update public.profiles set role = 'admin' where id = v_student;
  get diagnostics v_n = row_count;
  if v_n <> 0 then raise exception 'FAIL: student promoted themselves'; end if;

  begin
    insert into public.phases (name) values ('RLS smoke hack');
    raise exception 'FAIL: student inserted a phase';
  exception when insufficient_privilege then null;
  end;

  reset role;
  raise notice 'RLS smoke test passed';
end $$;

rollback;
