-- Keep the image agent's plan (rendered prompt, size and sketch memory) so a cloud record can be continued later.
alter table public.ai_generations
  add column if not exists plan jsonb;
