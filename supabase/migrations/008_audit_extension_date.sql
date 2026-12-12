-- Also track extension date changes in the workqueue audit trail (see 007).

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
      ('status_id',         old.status_id::text,         new.status_id::text),
      ('identifier',        old.identifier::text,        new.identifier::text),
      ('return_year',       old.return_year::text,       new.return_year::text),
      ('received_at',       old.received_at::text,       new.received_at::text),
      ('extension_date_id', old.extension_date_id::text, new.extension_date_id::text),
      ('notes',             old.notes::text,             new.notes::text)
    ) as t(field_name, old_value, new_value)
    where t.old_value is distinct from t.new_value
  loop
    insert into public.workqueue_history (workqueue_id, account_id, identifier, field_name, old_value, new_value, changed_by)
    values (new.id::text, new.account_id, new.identifier, f.field_name, f.old_value, f.new_value, auth.uid());
  end loop;
  return null;
end;
$$;

drop trigger if exists workqueue_history_trg on public.workqueue;
create trigger workqueue_history_trg
  after insert or update of status_id, identifier, return_year, received_at, extension_date_id, notes on public.workqueue
  for each row execute function public.log_workqueue_changes();
