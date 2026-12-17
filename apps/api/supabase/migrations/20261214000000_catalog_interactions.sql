-- Apply before deploying the API. Existing works can have no atlas association.
alter table public.ai_generations add column if not exists atlas_item_id varchar(100);
alter table public.user_works add column if not exists atlas_item_id varchar(100);

create or replace function public.toggle_like(p_user_id bigint, p_type text, p_target_id bigint)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  table_name text;
  exists_row boolean;
  removed bigint;
begin
  table_name := case p_type
    when 'heritage' then 'heritage'
    when 'work' then 'user_works'
    when 'comment' then 'comments'
    else null end;
  if table_name is null or p_target_id < 1 then raise exception 'invalid like target'; end if;
  -- Serialize both branches of the toggle, including an initially absent row.
  perform pg_advisory_xact_lock(hashtextextended('like:' || p_user_id || ':' || p_type || ':' || p_target_id, 0));
  execute format('select exists(select 1 from public.%I where id = $1 and status = 1 and deleted = false%s)',
    table_name, case when p_type = 'work' then ' and is_public = 1' else '' end)
    into exists_row using p_target_id;
  if not exists_row then raise exception 'like target not found'; end if;

  delete from public.user_likes
  where user_id = p_user_id and target_type = p_type and target_id = p_target_id
  returning id into removed;
  if removed is not null then
    execute format('update public.%I set like_count = greatest(0, like_count - 1) where id = $1', table_name) using p_target_id;
    return false;
  end if;
  insert into public.user_likes(user_id, target_type, target_id) values (p_user_id, p_type, p_target_id);
  execute format('update public.%I set like_count = like_count + 1 where id = $1', table_name) using p_target_id;
  return true;
end;
$$;

-- Supabase can grant EXECUTE directly to client roles in addition to PUBLIC.
do $$
declare
  signature regprocedure;
begin
  foreach signature in array array[
    'public.toggle_like(bigint,text,bigint)'::regprocedure,
    'public.toggle_collection(bigint,text,bigint)'::regprocedure,
    'public.increment_counter(text,bigint,text)'::regprocedure,
    'public.reserve_ai_generation(bigint,integer)'::regprocedure,
    'public.get_operational_metrics()'::regprocedure
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', signature);
    execute format('grant execute on function %s to service_role', signature);
  end loop;
end $$;

-- Filter before counting and paging. Keep soft-deleted records for moderation.
create or replace view public.visible_collections with (security_invoker = true) as
select c.id, c.user_id, c.target_type, c.created_at, t.record
from public.user_collections c
join lateral (
  select to_jsonb(h) as record from public.heritage h where c.target_type = 'heritage' and h.id = c.target_id and h.status = 1 and not h.deleted
  union all
  select to_jsonb(a) from public.traditional_arts a where c.target_type = 'art' and a.id = c.target_id and a.status = 1 and not a.deleted
  union all
  select to_jsonb(p) from public.celebrities p where c.target_type = 'celebrity' and p.id = c.target_id and p.status = 1 and not p.deleted
  union all
  select to_jsonb(n) from public.news n where c.target_type = 'news' and n.id = c.target_id and n.status = 1 and not n.deleted
  union all
  select to_jsonb(w) from public.user_works w where c.target_type = 'work' and w.id = c.target_id and w.status = 1 and not w.deleted and w.is_public = 1
) t on true
where not c.deleted;

-- One ordered page across all types, including results beyond the first 20.
create or replace view public.search_catalog with (security_invoker = true) as
select 'heritage'::text as type, id, name as title, description, cover_image, category, city, view_count, like_count, created_at
from public.heritage where status = 1 and not deleted
union all
select 'art', id, name, description, cover_image, category, city, view_count, like_count, created_at
from public.traditional_arts where status = 1 and not deleted
union all
select 'celebrity', id, name, description, avatar, null, city, view_count, like_count, created_at
from public.celebrities where status = 1 and not deleted
union all
select 'news', id, title, summary, cover_image, category, null, view_count, like_count, created_at
from public.news where status = 1 and not deleted
union all
select 'work', id, title, description, image_url, category, cultural_element, view_count, like_count, created_at
from public.user_works where status = 1 and not deleted and is_public = 1;

revoke all on public.visible_collections, public.search_catalog from public, anon, authenticated;
grant select on public.visible_collections, public.search_catalog to service_role;
