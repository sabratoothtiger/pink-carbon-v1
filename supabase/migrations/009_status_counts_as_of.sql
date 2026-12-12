-- Point-in-time status counts, for the dashboard's year-over-year comparison.
-- Rebuilds each item's status as of a moment from the audit trail (workqueue_history):
-- an item's status then is its latest status change on or before that moment.
--
-- Runs with the caller's rights (not security definer), so row-level security on
-- workqueue_history still limits it to accounts the caller belongs to.
-- Items deleted since then are still counted, because their history is kept.
-- Accounts only have history from when the audit trail was installed.

create or replace function public.get_status_counts_as_of(p_account_id bigint, p_as_of timestamptz)
returns table (status_id bigint, item_count bigint)
language sql
stable
set search_path = public
as $$
  select latest.status_id, count(*)::bigint
  from (
    select distinct on (h.workqueue_id) h.new_value::bigint as status_id
    from public.workqueue_history h
    where h.account_id = p_account_id
      and h.field_name = 'status_id'
      and h.changed_at <= p_as_of
    order by h.workqueue_id, h.changed_at desc, h.id desc
  ) latest
  group by latest.status_id;
$$;

revoke all on function public.get_status_counts_as_of(bigint, timestamptz) from public, anon;
grant execute on function public.get_status_counts_as_of(bigint, timestamptz) to authenticated;
