-- Per-organization status overrides: the column, the admin-only update function, and the customer-facing view that applies them.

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


-- Customer-facing status lookups (get_status_by_identifier) read this view, so apply the
-- organization's status overrides here. Same columns/types as before, so CREATE OR REPLACE
-- keeps the view's existing grants and options.
create or replace view public.workqueue_external_view as
select t.subdomain as company,
    w.return_year as year,
    w.identifier,
    w.external_queue_position,
    coalesce(nullif(btrim(t.status_overrides -> (s.id::text) ->> 'name_external'), ''), s.name_external) as status,
    coalesce(nullif(btrim(t.status_overrides -> (s.id::text) ->> 'description'), ''), s.description_external) as status_description
  from workqueue w
    join statuses s on w.status_id = s.id
    join accounts t on w.account_id = t.id;
