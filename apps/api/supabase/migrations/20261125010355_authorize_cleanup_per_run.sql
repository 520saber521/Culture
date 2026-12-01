create table public.work_image_cleanup_runs (
  id uuid primary key default gen_random_uuid(),
  expires_at timestamptz not null default now() + interval '2 minutes'
);
alter table public.work_image_cleanup_runs enable row level security;
revoke all on public.work_image_cleanup_runs from public, anon, authenticated;
grant select, delete on public.work_image_cleanup_runs to service_role;

create function public.claim_work_image_cleanup_run(run_id uuid)
returns boolean
language sql
set search_path = ''
as $$
  with claimed as (
    delete from public.work_image_cleanup_runs
    where id = run_id and expires_at > now()
    returning id
  )
  select exists (select from claimed);
$$;
revoke all on function public.claim_work_image_cleanup_run(uuid) from public, anon, authenticated;
grant execute on function public.claim_work_image_cleanup_run(uuid) to service_role;

-- A queued request carries a single-use run ID, never a reusable credential.
drop function public.verify_work_cleanup_token(text);
delete from vault.secrets where name = 'work_image_cleanup_token';
