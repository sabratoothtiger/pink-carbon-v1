-- Fix get_returns_ahead: the customer-facing queue is numbered per account (not per return year)
-- and kept compact (1..N) across Received returns, so "ahead of you" is simply position - 1.
-- Counting rows with a lower position was undercounting, because it only looked at the same
-- return year. Returns null when the return isn't found or has no queue position.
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
  select greatest(w.external_queue_position - 1, 0)
  from workqueue w
    join accounts t on w.account_id = t.id
  where t.subdomain = get_returns_ahead.subdomain
    and w.return_year = get_returns_ahead.return_year
    and w.identifier = get_returns_ahead.four_digit_number
    and w.external_queue_position is not null
  limit 1;
$$;

revoke all on function public.get_returns_ahead(text, integer, text) from public;
grant execute on function public.get_returns_ahead(text, integer, text) to anon, authenticated;
