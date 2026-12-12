-- Generalize the status history (006) into an audit trail of a workqueue item's key fields:
-- status, identifier, return year, received date and notes. One row per field changed.

alter table public.workqueue_status_history rename to workqueue_history;
alter index public.workqueue_status_history_item_idx rename to workqueue_history_item_idx;
alter policy "members read status history" on public.workqueue_history rename to "members read history";

alter table public.workqueue_history add column field_name text;
alter table public.workqueue_history add column old_value text;
alter table public.workqueue_history add column new_value text;

-- Existing rows are all status changes (values are status ids; the UI maps them to names).
update public.workqueue_history
set field_name = 'status_id', old_value = from_status_id::text, new_value = to_status_id::text;

alter table public.workqueue_history alter column field_name set not null;
alter table public.workqueue_history drop column from_status_id;
alter table public.workqueue_history drop column to_status_id;

drop trigger if exists workqueue_status_history_trg on public.workqueue;
drop function if exists public.log_workqueue_status_change();

create or replace function public.log_workqueue_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  f record;
begin
  if tg_op = 'INSERT' then
    -- Creation is recorded as the initial status (old value null).
    insert into public.workqueue_history (workqueue_id, account_id, identifier, field_name, old_value, new_value, changed_by)
    values (new.id::text, new.account_id, new.identifier, 'status_id', null, new.status_id::text, auth.uid());
    return null;
  end if;

  for f in
    select * from (values
      ('status_id',   old.status_id::text,   new.status_id::text),
      ('identifier',  old.identifier::text,  new.identifier::text),
      ('return_year', old.return_year::text, new.return_year::text),
      ('received_at', old.received_at::text, new.received_at::text),
      ('notes',       old.notes::text,       new.notes::text)
    ) as t(field_name, old_value, new_value)
    where t.old_value is distinct from t.new_value
  loop
    insert into public.workqueue_history (workqueue_id, account_id, identifier, field_name, old_value, new_value, changed_by)
    values (new.id::text, new.account_id, new.identifier, f.field_name, f.old_value, f.new_value, auth.uid());
  end loop;
  return null;
end;
$$;

create trigger workqueue_history_trg
  after insert or update of status_id, identifier, return_year, received_at, notes on public.workqueue
  for each row execute function public.log_workqueue_changes();
