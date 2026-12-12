-- Status counts at many moments in one call, for the dashboard's trend chart (day / week /
-- month / quarter / year, compared across years). For each timestamp in p_points it returns how many
-- returns were in each status at that moment, rebuilt from the audit trail like get_status_counts_as_of
-- (009), but in a single pass over the history instead of one scan per point.
--
-- point_index is the 1-based position of the timestamp in p_points. Moments with no recorded history
-- return no rows. Runs with the caller's rights, so row-level security limits it to the caller's accounts.

-- An earlier draft of this migration created a weekly-only version; drop it if it was ever applied.
drop function if exists public.get_weekly_status_counts(bigint, timestamptz, integer);

create or replace function public.get_status_counts_series(p_account_id bigint, p_points timestamptz[])
returns table (point_index integer, status_id bigint, item_count bigint)
language plpgsql
stable
set search_path = public
as $$
begin
  if coalesce(array_length(p_points, 1), 0) > 4000 then
    raise exception 'too many points (max 4000)';
  end if;

  return query
  with spans as (
    -- Each status change is valid from its changed_at until the item's next change.
    select h.new_value::bigint as span_status,
           h.changed_at as valid_from,
           lead(h.changed_at) over (partition by h.workqueue_id order by h.changed_at, h.id) as valid_to
    from public.workqueue_history h
    where h.account_id = p_account_id
      and h.field_name = 'status_id'
  )
  select pts.idx::integer, sp.span_status, count(*)::bigint
  from unnest(p_points) with ordinality as pts(ts, idx)
  join spans sp
    on sp.valid_from <= pts.ts
   and (sp.valid_to is null or sp.valid_to > pts.ts)
  group by pts.idx, sp.span_status;
end;
$$;

revoke all on function public.get_status_counts_series(bigint, timestamptz[]) from public, anon;
grant execute on function public.get_status_counts_series(bigint, timestamptz[]) to authenticated;
