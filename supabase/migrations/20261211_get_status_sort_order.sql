-- Lets the customer-facing widget place a return on the progress tracker exactly,
-- instead of guessing from the status text. get_status_by_identifier is left as-is
-- (its text result is still what customers read); this returns just the status's
-- position in the workflow (statuses.sort_order).
-- Returns null when there is no matching return.
create or replace function public.get_status_sort_order(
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
  select s.sort_order
  from workqueue w
    join statuses s on w.status_id = s.id
    join accounts t on w.account_id = t.id
  where t.subdomain = get_status_sort_order.subdomain
    and w.return_year = get_status_sort_order.return_year
    and w.identifier = get_status_sort_order.four_digit_number
  limit 1;
$$;

revoke all on function public.get_status_sort_order(text, integer, text) from public;
grant execute on function public.get_status_sort_order(text, integer, text) to anon, authenticated;
