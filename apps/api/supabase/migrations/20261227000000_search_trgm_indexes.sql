-- Accelerate substring ILIKE searches across search_catalog and public content lists (PERF-01).
-- Partial GIN trigram indexes match the exact public visibility filters to keep index size small.

create extension if not exists pg_trgm;

create index if not exists idx_heritage_name_trgm
  on public.heritage using gin (name gin_trgm_ops)
  where status = 1 and deleted = false;

create index if not exists idx_heritage_description_trgm
  on public.heritage using gin (description gin_trgm_ops)
  where status = 1 and deleted = false;

create index if not exists idx_traditional_arts_name_trgm
  on public.traditional_arts using gin (name gin_trgm_ops)
  where status = 1 and deleted = false;

create index if not exists idx_traditional_arts_description_trgm
  on public.traditional_arts using gin (description gin_trgm_ops)
  where status = 1 and deleted = false;

create index if not exists idx_celebrities_name_trgm
  on public.celebrities using gin (name gin_trgm_ops)
  where status = 1 and deleted = false;

create index if not exists idx_celebrities_description_trgm
  on public.celebrities using gin (description gin_trgm_ops)
  where status = 1 and deleted = false;

create index if not exists idx_news_title_trgm
  on public.news using gin (title gin_trgm_ops)
  where status = 1 and deleted = false;

create index if not exists idx_news_summary_trgm
  on public.news using gin (summary gin_trgm_ops)
  where status = 1 and deleted = false;

create index if not exists idx_user_works_title_trgm
  on public.user_works using gin (title gin_trgm_ops)
  where status = 1 and deleted = false and is_public = 1;

create index if not exists idx_user_works_description_trgm
  on public.user_works using gin (description gin_trgm_ops)
  where status = 1 and deleted = false and is_public = 1;

create index if not exists idx_user_works_element_trgm
  on public.user_works using gin (cultural_element gin_trgm_ops)
  where status = 1 and deleted = false and is_public = 1;

create index if not exists idx_city_features_name_trgm
  on public.city_features using gin (name gin_trgm_ops)
  where status = 1 and deleted = false;
