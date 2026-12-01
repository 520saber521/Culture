-- Run with psql against the disposable Supabase stack. Performance rows roll back.
\set ON_ERROR_STOP on
\pset pager off
\timing on

select version from supabase_migrations.schema_migrations order by version;
select current_setting('server_version') as postgres_version;
select count(*) as app_tables, count(*) filter (where c.relrowsecurity) as rls_enabled
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r';

select id, public, file_size_limit from storage.buckets order by id;
select count(*) as cron_jobs from cron.job;

select p.proname,
       has_function_privilege('anon', p.oid, 'execute') as anon_execute,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated_execute
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef
order by p.proname;

select count(*) as test_accounts,
       count(*) filter (where encrypted_password ~ '^\$2[aby]\$') as bcrypt_hashes
from auth.users where raw_user_meta_data->>'username' like 'audit_%';

select application_name, state, count(*)
from pg_stat_activity where datname = current_database()
group by application_name, state order by count(*) desc;

begin;

do $$
begin
  begin
    insert into public.creator_follows (follower_id, creator_id) values (-1, -2);
    raise exception 'Foreign key constraint was not enforced';
  exception when foreign_key_violation then
    raise notice 'DB-01 Foreign key constraint returned %', sqlstate;
  end;
  begin
    insert into public.cities (name, code) values (null, 'audit_null');
    raise exception 'Not null constraint was not enforced';
  exception when not_null_violation then
    raise notice 'DB-02 Not null constraint returned %', sqlstate;
  end;
end
$$;

insert into public.news (title, summary, publish_time, status)
select 'audit-plan-' || n, 'isolated benchmark', now() - n * interval '1 second', 1
from generate_series(1, 20000) n;

analyze public.news;
\echo DB-03 shallow page
explain (analyze, buffers)
select * from public.news where status = 1 and deleted = false order by publish_time desc limit 20;
\echo DB-03 deep page
explain (analyze, buffers)
select * from public.news where status = 1 and deleted = false order by publish_time desc limit 20 offset 19000;
\echo DB-04 search with substring and view-count ordering
explain (analyze, buffers)
select * from public.news where status = 1 and deleted = false
and (title ilike '%audit-plan-1234%' or summary ilike '%audit-plan-1234%')
order by view_count desc limit 20;

rollback;

do $$
begin
  if exists (select from public.news where title like 'audit-plan-%') then
    raise exception 'Bulk performance data remains after rollback';
  end if;
  raise notice 'DB-05 Bulk performance transaction rolled back';
end
$$;
