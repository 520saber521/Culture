-- All access goes through the Hono API and its service role.
create table public.creator_follows (
  follower_id bigint not null references public.profiles(id) on delete cascade,
  creator_id bigint not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, creator_id),
  check (follower_id <> creator_id)
);
create index creator_follows_creator_idx on public.creator_follows (creator_id);
alter table public.creator_follows enable row level security;
revoke all on public.creator_follows from public, anon, authenticated;
grant select, insert, delete on public.creator_follows to service_role;

create table public.account_recovery_codes (
  user_id bigint primary key references public.profiles(id) on delete cascade,
  code_hash text not null,
  created_at timestamptz not null default now()
);
alter table public.account_recovery_codes enable row level security;
revoke all on public.account_recovery_codes from public, anon, authenticated;
grant select, insert, update, delete on public.account_recovery_codes to service_role;

alter table public.ai_generations
  add column prompt text,
  add column image_path text;
create index ai_generations_history_idx on public.ai_generations (user_id, id desc) where prompt is not null;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ai-generations', 'ai-generations', false, 16777216, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

-- 0 draft, 1 published, 2 withdrawn, 3 pending review, 4 changes requested.
do $$
declare
  target text;
begin
  foreach target in array array['heritage','traditional_arts','celebrities','news','city_features','cities','categories']
  loop
    execute format('alter table public.%I add column if not exists updated_by bigint references public.profiles(id) on delete set null', target);
    execute format('alter table public.%I add column review_message text', target);
    execute format('alter table public.%I add column submitted_by bigint references public.profiles(id) on delete set null', target);
    execute format('create index on public.%I (updated_at desc) where status = 3 and deleted = false', target);
  end loop;
end;
$$;

-- The catalog owns historical and manually edited rows. The seed migration
-- only inserts missing records and never overwrites editorial work.
