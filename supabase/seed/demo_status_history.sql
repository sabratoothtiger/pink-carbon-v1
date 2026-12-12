-- Backfills believable status history for a DEMO account, so the dashboard's
-- year-over-year comparison has something to show. Not a migration: run it by hand
-- in the Supabase SQL editor, after migrations 007-010.
--
-- For every return in the account it writes a status timeline from its received date
-- up to its current status (workflow order, spread over a few weeks, deterministic per
-- return). Returns received more than a year ago therefore show up in last year's
-- snapshot at whatever stage they had reached by then.
--
-- Re-runnable: it first removes this account's earlier system-written history
-- (rows with no changed_by) and keeps changes real users made in the app.
-- It also records when each extension date was set.
-- This DELETES history. Only point it at a demo account.

do $$
declare
  v_subdomain constant text := 'demo';   -- <-- EDIT: the demo account's subdomain
  v_account   bigint;
  r           record;
  v_steps     bigint[];
  v_n         int;
  v_i         int;
  v_hash      bigint;
  v_start     timestamptz;
  v_end       timestamptz;
  v_prev      bigint;
begin
  select id into v_account from public.accounts where subdomain = v_subdomain;
  if v_account is null then
    raise exception 'No account with subdomain "%": edit v_subdomain at the top of this script', v_subdomain;
  end if;

  delete from public.workqueue_history where account_id = v_account and changed_by is null;

  for r in
    select w.id::text as wid, w.identifier, w.status_id, w.received_at, w.extension_date_id,
           s.sort_order as cur_order, s.name_internal as cur_name
    from public.workqueue w
    join public.statuses s on s.id = w.status_id
    where w.account_id = v_account
  loop
    v_hash := abs(hashtext(r.wid));

    -- Workflow statuses up to the current one. "Extended" is a side branch: only when it is the current status.
    select array_agg(s.id order by s.sort_order) into v_steps
    from public.statuses s
    where s.sort_order <= r.cur_order
      and s.sort_order < 1000
      and (s.name_internal <> 'Extended' or s.id = r.status_id);

    v_n := coalesce(array_length(v_steps, 1), 0);
    continue when v_n = 0;

    -- Completed returns took roughly 2-10 weeks; others reached their current stage in 1-6 weeks. Never in the future.
    v_start := coalesce(r.received_at, now());
    v_end := least(now(), v_start + make_interval(days =>
      case when r.cur_name = 'Completed' then 14 + (v_hash % 57)::int else 5 + (v_hash % 38)::int end));

    v_prev := null;
    for v_i in 1..v_n loop
      insert into public.workqueue_history
        (workqueue_id, account_id, identifier, field_name, old_value, new_value, changed_by, changed_at)
      values
        (r.wid, v_account, r.identifier, 'status_id', v_prev::text, v_steps[v_i]::text, null,
         v_start + (v_end - v_start) * ((v_i - 1)::numeric / greatest(v_n - 1, 1)));
      v_prev := v_steps[v_i];
    end loop;

    -- A return that has an extension date got it partway through its timeline.
    if r.extension_date_id is not null then
      insert into public.workqueue_history
        (workqueue_id, account_id, identifier, field_name, old_value, new_value, changed_by, changed_at)
      values (r.wid, v_account, r.identifier, 'extension_date_id', null, r.extension_date_id::text, null,
              v_start + (v_end - v_start) * 0.5);
    end if;
  end loop;
end $$;

-- Check (run separately if you like): status counts now vs. a year ago. Needs migration 009.
with demo as (select id from public.accounts where subdomain = 'demo')  -- <-- EDIT: same subdomain as above
select s.name_internal as status,
       coalesce(then_.item_count, 0) as a_year_ago,
       coalesce(now_.item_count, 0)  as now
from public.statuses s
cross join demo
left join lateral public.get_status_counts_as_of(demo.id, now() - interval '1 year') then_ on then_.status_id = s.id
left join lateral public.get_status_counts_as_of(demo.id, now()) now_ on now_.status_id = s.id
where coalesce(then_.item_count, 0) + coalesce(now_.item_count, 0) > 0
order by s.sort_order;
