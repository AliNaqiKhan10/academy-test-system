-- =============================================================================
-- Make the FIRST admin. Run once in the Supabase SQL editor.
--
-- 1. Supabase Dashboard -> Authentication -> Users -> "Add user" -> "Create new user"
--    Enter the admin's email and a strong password, tick "Auto Confirm User".
-- 2. Replace the email below and run this script.
--
-- After this, create further admins/students from the app's admin panel.
-- =============================================================================
do $$
declare
  v_email text := lower(trim('admin@your-academy.com'));  -- <-- CHANGE ME
  v_id    uuid;
begin
  select id into v_id from auth.users where lower(email) = v_email;
  if v_id is null then
    raise exception 'No auth user with email %. Create it in Authentication -> Users first.', v_email;
  end if;

  update auth.users
     set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
   where id = v_id;

  update public.profiles
     set role = 'admin', batch_id = null, is_active = true,
         full_name = case when full_name = '' then 'Administrator' else full_name end
   where id = v_id;

  raise notice 'User % is now an admin', v_email;
end $$;
