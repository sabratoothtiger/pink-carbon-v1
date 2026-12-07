-- Free-form per-user preferences, e.g. {"theme": "light"}. Add keys as needed; no migration required.
alter table public.profiles
  add column if not exists settings jsonb not null default '{}'::jsonb;
