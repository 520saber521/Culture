create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret(
  replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  'work_image_cleanup_token',
  'Permits only the work image cleanup Edge Function'
)
where not exists (select from vault.secrets where name = 'work_image_cleanup_token');

create function public.verify_work_cleanup_token(candidate text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select from vault.decrypted_secrets
    where name = 'work_image_cleanup_token'
      and decrypted_secret = candidate
  );
$$;
revoke all on function public.verify_work_cleanup_token(text) from public, anon, authenticated;
grant execute on function public.verify_work_cleanup_token(text) to service_role;
