-- =============================================================================
-- 0003 · Realtime: broadcast schedule changes so open student dashboards
-- refresh immediately. Realtime respects RLS, so students only receive
-- changes to rows they are allowed to read.
-- =============================================================================
do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    raise notice 'supabase_realtime publication not found; skipping (not a Supabase database).';
    return;
  end if;
  foreach t in array array['tests', 'syllabus_topics', 'phases', 'subjects'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
