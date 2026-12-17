-- Private reading milestones. The API derives user_id from the session.
create table if not exists public.passport_marks (
  user_id bigint not null references public.profiles(id) on delete cascade,
  mark text not null check (mark ~ '^(visit|read|create):[a-z0-9-]{1,80}$'),
  first_at bigint not null check (first_at > 0),
  primary key (user_id, mark)
);

alter table public.passport_marks enable row level security;
revoke all on public.passport_marks from public, anon, authenticated;
grant select, insert, update on public.passport_marks to service_role;

-- Concurrent devices can submit the same stamp, even out of order.
create or replace function public.merge_passport(p_user_id bigint, p_marks jsonb)
returns jsonb language plpgsql security invoker set search_path = public as $$
begin
  insert into public.passport_marks as existing (user_id, mark, first_at)
    select p_user_id, key, value::bigint from jsonb_each_text(p_marks) order by key
    on conflict (user_id, mark) do update set first_at = excluded.first_at
    where existing.first_at > excluded.first_at;
  return (select coalesce(jsonb_object_agg(mark, first_at), '{}'::jsonb)
          from public.passport_marks where user_id = p_user_id);
end;
$$;
revoke all on function public.merge_passport(bigint,jsonb) from public, anon, authenticated;
grant execute on function public.merge_passport(bigint,jsonb) to service_role;
