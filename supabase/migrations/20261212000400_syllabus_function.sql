-- =============================================================================
-- 0004 · Atomically replace a test's syllabus topics.
-- SECURITY INVOKER: runs with the caller's rights, so RLS still applies and
-- only admins can change topics. The explicit check gives a clear error.
-- =============================================================================
create or replace function public.replace_syllabus_topics(p_test_id uuid, p_topics text[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can change the syllabus' using errcode = '42501';
  end if;

  if coalesce(array_length(p_topics, 1), 0) > 100 then
    raise exception 'At most 100 syllabus topics are allowed' using errcode = '23514';
  end if;

  delete from public.syllabus_topics where test_id = p_test_id;

  insert into public.syllabus_topics (test_id, title, sort_order)
  select p_test_id, btrim(topic), ord::int
  from unnest(coalesce(p_topics, '{}'::text[])) with ordinality as u(topic, ord)
  where btrim(topic) <> '';
end;
$$;

revoke all on function public.replace_syllabus_topics(uuid, text[]) from public, anon;
grant execute on function public.replace_syllabus_topics(uuid, text[]) to authenticated;
