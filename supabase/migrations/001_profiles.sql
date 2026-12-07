-- Per-user profiles: name and free-form settings. (Combines the profile table and the settings column.)

-- Per-user profile (name now; add further personal settings as columns).
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Bypasses RLS on account_users so the policy below can't recurse or be blocked.
create or replace function public.shares_account_with(p_user_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.account_users me
    join public.account_users other on other.account_id = me.account_id
    where me.user_id = auth.uid() and other.user_id = p_user_id
  );
$$;
revoke all on function public.shares_account_with(uuid) from public, anon;
grant execute on function public.shares_account_with(uuid) to authenticated;

-- You can read your own profile and those of people in your accounts.
create policy "profiles are visible to teammates" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.shares_account_with(id));

create policy "users insert their own profile" on public.profiles
  for insert to authenticated
  with check (id = auth.uid());

create policy "users update their own profile" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- New sign-ups get a profile automatically (name from sign-up metadata).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, first_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'first_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill existing users.
insert into public.profiles (id, first_name)
select id, coalesce(raw_user_meta_data->>'first_name', split_part(email, '@', 1))
from auth.users
on conflict (id) do nothing;


-- Free-form per-user preferences, e.g. {"theme": "light"}. Add keys as needed; no migration required.
alter table public.profiles
  add column if not exists settings jsonb not null default '{}'::jsonb;
