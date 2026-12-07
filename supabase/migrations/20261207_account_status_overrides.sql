-- Per-organization overrides of the global status defaults (public.statuses stays the shared default).
-- Shape: { "<status_id>": { "name_internal"?: text, "name_external"?: text, "description"?: text, "severity_color"?: text } }
-- A missing key means "use the default".
alter table public.accounts
  add column if not exists status_overrides jsonb not null default '{}'::jsonb;

-- Only admins of the account may change its overrides.
create or replace function public.update_account_status_overrides(p_account_id bigint, p_overrides jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if jsonb_typeof(p_overrides) is distinct from 'object' then
    raise exception 'overrides must be a JSON object';
  end if;
  if not exists (
    select 1 from public.account_users
    where account_id = p_account_id and user_id = auth.uid() and role = 'admin'
  ) then
    raise exception 'not authorized';
  end if;
  update public.accounts set status_overrides = p_overrides where id = p_account_id;
end;
$$;

revoke all on function public.update_account_status_overrides(bigint, jsonb) from public, anon;
grant execute on function public.update_account_status_overrides(bigint, jsonb) to authenticated;
