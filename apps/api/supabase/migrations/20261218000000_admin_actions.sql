-- Keep moderation, role changes and their audit entries in the same transaction.
create or replace function public.change_staff_role(p_actor bigint, p_target bigint, p_expected text, p_role text)
returns boolean language plpgsql security invoker set search_path = public as $$
begin
  if p_actor = p_target or p_role is null or p_role not in ('user','editor','reviewer')
      or p_expected not in ('user','editor','reviewer') or p_role = p_expected then return false; end if;
  perform 1 from public.profiles where id = p_actor and role = 'admin' and status = 1 and not deleted for share;
  if not found then return false; end if;
  update public.profiles set role = p_role
    where id = p_target and role = p_expected and status = 1 and not deleted;
  if not found then return false; end if;
  insert into public.operation_logs(operator_id, action, target_type, target_id)
    values (p_actor, 'role_' || p_expected || '_' || p_role, 'profile', p_target);
  return true;
end;
$$;

create or replace function public.review_content_report(p_actor bigint, p_report bigint, p_action text)
returns boolean language plpgsql security invoker set search_path = public as $$
declare
  entry public.content_reports%rowtype;
begin
  if p_action is null or p_action not in ('hide','dismiss') then return false; end if;
  perform 1 from public.profiles where id = p_actor and role in ('admin','reviewer') and status = 1 and not deleted for share;
  if not found then return false; end if;
  select * into entry from public.content_reports where id = p_report and status = 'pending' for update;
  if not found then return false; end if;
  if p_action = 'hide' then
    if entry.target_type = 'work' then
      update public.user_works set status = 2 where id = entry.target_id and not deleted and status = 1 and is_public = 1;
    else
      update public.comments set status = 2 where id = entry.target_id and not deleted and status = 1;
    end if;
    if not found then return false; end if;
  end if;
  update public.content_reports set status = case when p_action = 'hide' then 'hidden' else 'dismissed' end,
    reviewed_by = p_actor, reviewed_at = now() where id = p_report;
  insert into public.operation_logs(operator_id, action, target_type, target_id)
    values (p_actor, p_action, entry.target_type, entry.target_id);
  return true;
end;
$$;

revoke all on function public.change_staff_role(bigint,bigint,text,text), public.review_content_report(bigint,bigint,text) from public, anon, authenticated;
grant execute on function public.change_staff_role(bigint,bigint,text,text), public.review_content_report(bigint,bigint,text) to service_role;
