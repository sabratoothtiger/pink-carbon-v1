-- Admin functions for an account: rename it, and manage its members.

-- Lets an account admin rename their account (accounts.display_name only).
create or replace function public.update_account_display_name(p_account_id bigint, p_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_name is null or btrim(p_name) = '' or char_length(btrim(p_name)) > 100 then
    raise exception 'invalid name';
  end if;
  if not exists (
    select 1 from public.account_users
    where account_id = p_account_id and user_id = auth.uid() and role = 'admin'
  ) then
    raise exception 'not authorized';
  end if;
  update public.accounts set display_name = btrim(p_name) where id = p_account_id;
end;
$$;

revoke all on function public.update_account_display_name(bigint, text) from public, anon;
grant execute on function public.update_account_display_name(bigint, text) to authenticated;


-- Account user management for admins. All functions require the caller to be an admin of the account.

-- Members with their login email and activity (auth.users isn't readable from the client).
create or replace function public.get_account_members(p_account_id bigint)
returns table (
  user_id uuid,
  email text,
  first_name text,
  role text,
  last_sign_in_at timestamptz,
  invited_at timestamptz,
  email_confirmed_at timestamptz
)
language plpgsql
security definer
set search_path = public, auth
stable
as $$
begin
  -- Qualified with an alias: unqualified user_id/role would clash with the output columns.
  if not exists (
    select 1 from public.account_users me
    where me.account_id = p_account_id and me.user_id = auth.uid() and me.role::text = 'admin'
  ) then
    raise exception 'not authorized';
  end if;

  return query
  select u.id, u.email::text,
         coalesce(p.first_name, u.raw_user_meta_data->>'first_name'),
         au.role::text, u.last_sign_in_at, u.invited_at, u.email_confirmed_at
  from public.account_users au
  join auth.users u on u.id = au.user_id
  left join public.profiles p on p.id = u.id
  where au.account_id = p_account_id
  order by (au.role::text = 'admin') desc, lower(coalesce(p.first_name, u.email));
end;
$$;

create or replace function public.set_account_member_role(p_account_id bigint, p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_role not in ('admin', 'staff') then
    raise exception 'invalid role';
  end if;
  if not exists (
    select 1 from public.account_users
    where account_id = p_account_id and user_id = auth.uid() and role::text = 'admin'
  ) then
    raise exception 'not authorized';
  end if;
  -- Never leave an account without an admin.
  if p_role <> 'admin'
     and exists (select 1 from public.account_users where account_id = p_account_id and user_id = p_user_id and role::text = 'admin')
     and (select count(*) from public.account_users where account_id = p_account_id and role::text = 'admin') <= 1 then
    raise exception 'an account needs at least one admin';
  end if;
  -- format(%L) so this works whether role is text or an enum.
  execute format('update public.account_users set role = %L where account_id = $1 and user_id = $2', p_role)
    using p_account_id, p_user_id;
end;
$$;

create or replace function public.remove_account_member(p_account_id bigint, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.account_users
    where account_id = p_account_id and user_id = auth.uid() and role::text = 'admin'
  ) then
    raise exception 'not authorized';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'you cannot remove yourself';
  end if;
  delete from public.account_users where account_id = p_account_id and user_id = p_user_id;
end;
$$;

-- Used only by the server-side invite action (service role) to add someone who already has a login.
create or replace function public.get_user_id_by_email(p_email text)
returns uuid
language sql
security definer
set search_path = auth
stable
as $$
  select id from auth.users where lower(email) = lower(p_email) limit 1;
$$;

revoke all on function public.get_account_members(bigint) from public, anon;
revoke all on function public.set_account_member_role(bigint, uuid, text) from public, anon;
revoke all on function public.remove_account_member(bigint, uuid) from public, anon;
revoke all on function public.get_user_id_by_email(text) from public, anon, authenticated;
grant execute on function public.get_account_members(bigint) to authenticated;
grant execute on function public.set_account_member_role(bigint, uuid, text) to authenticated;
grant execute on function public.remove_account_member(bigint, uuid) to authenticated;
grant execute on function public.get_user_id_by_email(text) to service_role;
