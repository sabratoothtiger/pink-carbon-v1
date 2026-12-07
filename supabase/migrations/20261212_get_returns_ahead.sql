-- How many returns are ahead of this one in the customer-facing queue, for the widget's
-- "N ahead of you" display. Counts returns in the same account and return year with a lower
-- external_queue_position that are not Completed (Completed is identified by its internal
-- name, never an id). Returns null when the return isn't found or has no queue position.
create or replace function public.get_returns_ahead(
  subdomain text,
  return_year integer,
  four_digit_number text
)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  with me as (
    select w.account_id, w.external_queue_position as pos
    from workqueue w
      join accounts t on w.account_id = t.id
    where t.subdomain = get_returns_ahead.subdomain
      and w.return_year = get_returns_ahead.return_year
      and w.identifier = get_returns_ahead.four_digit_number
    limit 1
  )
  select count(*)::integer
  from me
    join workqueue o on o.account_id = me.account_id
    join statuses s on o.status_id = s.id
  where me.pos is not null
    and o.return_year = get_returns_ahead.return_year
    and o.external_queue_position < me.pos
    and lower(s.name_internal) <> 'completed'
  having exists (select 1 from me where me.pos is not null);
$$;

revoke all on function public.get_returns_ahead(text, integer, text) from public;
grant execute on function public.get_returns_ahead(text, integer, text) to anon, authenticated;
