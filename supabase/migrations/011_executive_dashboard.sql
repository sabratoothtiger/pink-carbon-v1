-- Executive dashboard: dashboard settings, season (return year) scoping for the history
-- functions, and the metrics the scorecard needs, all rebuilt from the audit trail.
--
-- "Completion" means a status change INTO Completed from some earlier status (old_value is not
-- null), so the seed rows written when history was first installed are never mistaken for one.
-- All functions run with the caller's rights, so row-level security limits them to the caller's accounts.
-- When p_return_year is given, only returns with that return year are counted (deleted returns,
-- which no longer have a return year, drop out of such counts).

-- ---------------------------------------------------------------- extension backfill
-- The audit trail was first seeded with each return's status only. Do the same for extension dates that
-- were already set, so extension-rate numbers match the live data. (Same stand-in timestamp as that seed.)
insert into public.workqueue_history (workqueue_id, account_id, identifier, field_name, old_value, new_value, changed_at)
select w.id::text, w.account_id, w.identifier, 'extension_date_id', null, w.extension_date_id::text, coalesce(w.last_updated_at, now())
from public.workqueue w
where w.extension_date_id is not null
  and not exists (
    select 1 from public.workqueue_history h
    where h.workqueue_id = w.id::text and h.field_name = 'extension_date_id'
  );

-- ---------------------------------------------------------------- settings
alter table public.accounts
  add column if not exists dashboard_settings jsonb not null
  default '{"original_deadline":"04-15","extended_deadline":"10-15","at_risk_days":14}'::jsonb;

create or replace function public.update_account_dashboard_settings(p_account_id bigint, p_settings jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_orig text := p_settings->>'original_deadline';
  v_ext  text := p_settings->>'extended_deadline';
  v_days int;
begin
  if jsonb_typeof(p_settings) is distinct from 'object' then
    raise exception 'settings must be a JSON object';
  end if;
  -- MM-DD, and a real calendar day (checked against a leap year so 02-29 is allowed)
  if v_orig !~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$' or v_ext !~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$' then
    raise exception 'deadlines must be MM-DD';
  end if;
  perform to_date('2000-' || v_orig, 'YYYY-MM-DD'), to_date('2000-' || v_ext, 'YYYY-MM-DD');
  if to_char(to_date('2000-' || v_orig, 'YYYY-MM-DD'), 'MM-DD') <> v_orig
     or to_char(to_date('2000-' || v_ext, 'YYYY-MM-DD'), 'MM-DD') <> v_ext then
    raise exception 'deadlines must be real dates';
  end if;
  v_days := (p_settings->>'at_risk_days')::int;
  if v_days is null or v_days < 0 or v_days > 120 then
    raise exception 'at_risk_days must be between 0 and 120';
  end if;
  if not exists (
    select 1 from public.account_users
    where account_id = p_account_id and user_id = auth.uid() and role::text = 'admin'
  ) then
    raise exception 'not authorized';
  end if;
  update public.accounts
     set dashboard_settings = jsonb_build_object('original_deadline', v_orig, 'extended_deadline', v_ext, 'at_risk_days', v_days)
   where id = p_account_id;
end;
$$;

revoke all on function public.update_account_dashboard_settings(bigint, jsonb) from public, anon;
grant execute on function public.update_account_dashboard_settings(bigint, jsonb) to authenticated;

-- ---------------------------------------------------------------- status counts (now scoped by return year)
drop function if exists public.get_status_counts_as_of(bigint, timestamptz);
drop function if exists public.get_status_counts_series(bigint, timestamptz[]);

create or replace function public.get_status_counts_as_of(
  p_account_id bigint, p_as_of timestamptz, p_return_year integer default null)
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
      and (p_return_year is null or h.workqueue_id in (
            select w.id::text from public.workqueue w
            where w.account_id = p_account_id and w.return_year = p_return_year))
    order by h.workqueue_id, h.changed_at desc, h.id desc
  ) latest
  group by latest.status_id;
$$;

create or replace function public.get_status_counts_series(
  p_account_id bigint, p_points timestamptz[], p_return_year integer default null)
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
    select h.new_value::bigint as span_status,
           h.changed_at as valid_from,
           lead(h.changed_at) over (partition by h.workqueue_id order by h.changed_at, h.id) as valid_to
    from public.workqueue_history h
    where h.account_id = p_account_id
      and h.field_name = 'status_id'
      and (p_return_year is null or h.workqueue_id in (
            select w.id::text from public.workqueue w
            where w.account_id = p_account_id and w.return_year = p_return_year))
  )
  select pts.idx::integer, sp.span_status, count(*)::bigint
  from unnest(p_points) with ordinality as pts(ts, idx)
  join spans sp
    on sp.valid_from <= pts.ts
   and (sp.valid_to is null or sp.valid_to > pts.ts)
  group by pts.idx, sp.span_status;
end;
$$;

revoke all on function public.get_status_counts_as_of(bigint, timestamptz, integer) from public, anon;
revoke all on function public.get_status_counts_series(bigint, timestamptz[], integer) from public, anon;
grant execute on function public.get_status_counts_as_of(bigint, timestamptz, integer) to authenticated;
grant execute on function public.get_status_counts_series(bigint, timestamptz[], integer) to authenticated;

-- ---------------------------------------------------------------- headline metrics at a moment
-- Totals, completions, extension use and turnaround as of p_as_of, for one season or all returns.
-- turnaround = received date to the most recent move into Completed, over returns completed by then.
-- completions_28d = moves into Completed in the 28 days up to p_as_of (the recent pace).
create or replace function public.get_pace_metrics(
  p_account_id bigint, p_as_of timestamptz, p_return_year integer default null)
returns table (
  total integer, completed integer, active integer, on_extension integer,
  avg_turnaround_days numeric, turnaround_n integer, completions_28d integer)
language sql
stable
set search_path = public
as $$
  with ids as (
    select (select id from public.statuses where lower(name_internal) = 'completed' limit 1) as completed_id,
           (select id from public.statuses where lower(name_internal) = 'extended'  limit 1) as extended_id
  ),
  scope as (
    select w.id::text as wid, w.received_at::timestamptz as received_at
    from public.workqueue w
    where w.account_id = p_account_id and (p_return_year is null or w.return_year = p_return_year)
  ),
  scoped_history as (
    select h.* from public.workqueue_history h
    where h.account_id = p_account_id and h.changed_at <= p_as_of
      and (p_return_year is null or h.workqueue_id in (select wid from scope))
  ),
  cur_status as (
    select distinct on (workqueue_id) workqueue_id, new_value::bigint as status_id
    from scoped_history where field_name = 'status_id'
    order by workqueue_id, changed_at desc, id desc
  ),
  cur_ext as (
    select distinct on (workqueue_id) workqueue_id, new_value as ext
    from scoped_history where field_name = 'extension_date_id'
    order by workqueue_id, changed_at desc, id desc
  ),
  completions as (
    select h.workqueue_id, max(h.changed_at) as completed_at
    from scoped_history h, ids
    where h.field_name = 'status_id' and h.new_value = ids.completed_id::text and h.old_value is not null
    group by h.workqueue_id
  ),
  base as (
    select cs.workqueue_id, cs.status_id, ce.ext, c.completed_at, s.received_at
    from cur_status cs
    left join cur_ext ce on ce.workqueue_id = cs.workqueue_id
    left join completions c on c.workqueue_id = cs.workqueue_id
    left join scope s on s.wid = cs.workqueue_id
  )
  select
    count(*)::integer,
    (count(*) filter (where b.status_id = ids.completed_id))::integer,
    (count(*) filter (where b.status_id is distinct from ids.completed_id))::integer,
    (count(*) filter (where b.status_id = ids.extended_id or (b.ext is not null and b.ext <> '')))::integer,
    round(avg(extract(epoch from (b.completed_at - b.received_at)) / 86400.0)
          filter (where b.status_id = ids.completed_id and b.completed_at is not null and b.received_at is not null
                    and b.completed_at >= b.received_at)::numeric, 1),
    (count(*) filter (where b.status_id = ids.completed_id and b.completed_at is not null and b.received_at is not null
                        and b.completed_at >= b.received_at))::integer,
    (count(*) filter (where b.completed_at > p_as_of - interval '28 days'))::integer
  from base b cross join ids;
$$;

-- ---------------------------------------------------------------- weekly flow
-- For each of the last p_weeks weeks (weeks_ago 0 = the week ending p_end): returns received,
-- returns completed, and how many were still active at the end of the week.
create or replace function public.get_weekly_flow(
  p_account_id bigint, p_end timestamptz, p_weeks integer, p_return_year integer default null)
returns table (weeks_ago integer, week_end timestamptz, received integer, completed integer, active_end integer)
language sql
stable
set search_path = public
as $$
  with ids as (
    select (select id from public.statuses where lower(name_internal) = 'completed' limit 1) as completed_id
  ),
  scope as (
    select w.id::text as wid, w.received_at::timestamptz as received_at
    from public.workqueue w
    where w.account_id = p_account_id and (p_return_year is null or w.return_year = p_return_year)
  ),
  done as (
    select h.workqueue_id, h.changed_at
    from public.workqueue_history h, ids
    where h.account_id = p_account_id and h.field_name = 'status_id'
      and h.new_value = ids.completed_id::text and h.old_value is not null
      and (p_return_year is null or h.workqueue_id in (select wid from scope))
  )
  select n.weeks_ago, we.week_end,
         (select count(*)::integer from scope s where s.received_at >  we.week_end - interval '7 days' and s.received_at <= we.week_end),
         (select count(*)::integer from done d  where d.changed_at  >  we.week_end - interval '7 days' and d.changed_at  <= we.week_end),
         (select coalesce(sum(c.item_count), 0)::integer
            from public.get_status_counts_as_of(p_account_id, we.week_end, p_return_year) c, ids
            where c.status_id is distinct from ids.completed_id)
  from generate_series(0, greatest(least(coalesce(p_weeks, 12), 104), 1) - 1) as n(weeks_ago)
  cross join lateral (select p_end - n.weeks_ago * interval '7 days' as week_end) we
  order by n.weeks_ago;
$$;

-- ---------------------------------------------------------------- stuck returns
-- Every active return with how long it has sat in its current status, next to what is usual for that
-- status (median and 75th percentile of how long returns spent in it before moving on, from history).
-- Slow returns are listed first, then by time waited.
-- is_slow = longer than the 75th percentile, at least 3 days, and enough history (5+ examples) to judge.
create or replace function public.get_stuck_returns(p_account_id bigint, p_return_year integer default null)
returns table (
  workqueue_id text, identifier text, status_id bigint, entered_at timestamptz, days_in_status numeric,
  typical_days numeric, p75_days numeric, samples integer, is_slow boolean)
language sql
stable
set search_path = public
as $$
  with ids as (
    select (select id from public.statuses where lower(name_internal) = 'completed' limit 1) as completed_id
  ),
  spans as (
    select h.workqueue_id, h.new_value::bigint as span_status, h.changed_at as valid_from,
           lead(h.changed_at) over (partition by h.workqueue_id order by h.changed_at, h.id) as valid_to
    from public.workqueue_history h
    where h.account_id = p_account_id and h.field_name = 'status_id'
  ),
  typical as (
    select span_status,
           percentile_cont(0.5)  within group (order by extract(epoch from (valid_to - valid_from)) / 86400.0) as med,
           percentile_cont(0.75) within group (order by extract(epoch from (valid_to - valid_from)) / 86400.0) as p75,
           count(*)::integer as n
    from spans
    where valid_to is not null
    group by span_status
  )
  select s.workqueue_id, w.identifier, s.span_status, s.valid_from,
         round((extract(epoch from (now() - s.valid_from)) / 86400.0)::numeric, 1),
         round(t.med::numeric, 1), round(t.p75::numeric, 1), coalesce(t.n, 0),
         coalesce(t.n >= 5
                  and extract(epoch from (now() - s.valid_from)) / 86400.0 > t.p75
                  and extract(epoch from (now() - s.valid_from)) / 86400.0 >= 3, false)
  from spans s
  join public.workqueue w on w.id::text = s.workqueue_id and w.account_id = p_account_id
  cross join ids
  left join typical t on t.span_status = s.span_status
  where s.valid_to is null
    and s.span_status is distinct from ids.completed_id
    and (p_return_year is null or w.return_year = p_return_year)
  order by 9 desc, 5 desc;  -- slow ones first (so a row limit never hides them), then longest wait
$$;

revoke all on function public.get_pace_metrics(bigint, timestamptz, integer) from public, anon;
revoke all on function public.get_weekly_flow(bigint, timestamptz, integer, integer) from public, anon;
revoke all on function public.get_stuck_returns(bigint, integer) from public, anon;
grant execute on function public.get_pace_metrics(bigint, timestamptz, integer) to authenticated;
grant execute on function public.get_weekly_flow(bigint, timestamptz, integer, integer) to authenticated;
grant execute on function public.get_stuck_returns(bigint, integer) to authenticated;

-- ---------------------------------------------------------------- return years in use
-- The distinct return years for the season switch (a plain select would stop at the API's row limit).
create or replace function public.get_return_years(p_account_id bigint)
returns setof integer
language sql
stable
set search_path = public
as $$
  select distinct w.return_year
  from public.workqueue w
  where w.account_id = p_account_id and w.return_year is not null
  order by 1 desc;
$$;

revoke all on function public.get_return_years(bigint) from public, anon;
grant execute on function public.get_return_years(bigint) to authenticated;
