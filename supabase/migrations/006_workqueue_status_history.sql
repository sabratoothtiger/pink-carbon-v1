-- Status history: every change to a workqueue item's status is logged automatically by a trigger,
-- so history is recorded no matter which client or code path changes the status.

create table if not exists public.workqueue_status_history (
  id bigint generated always as identity primary key,
  -- Deliberately no foreign key: history outlives a deleted item (workqueue.id's type isn't fixed in this repo).
  workqueue_id text not null,
  account_id bigint not null,
  identifier text,                 -- snapshot, so history stays readable after an item is deleted
  from_status_id bigint,           -- null for the first entry (item created)
  to_status_id bigint not null,
  changed_by uuid,                 -- auth.uid() of whoever made the change; null for system/imports
  changed_at timestamptz not null default now()
);

create index if not exists workqueue_status_history_item_idx
  on public.workqueue_status_history (account_id, workqueue_id, changed_at desc);

alter table public.workqueue_status_history enable row level security;

-- Members can read their account's history. Nobody writes directly; only the trigger below does.
create policy "members read status history" on public.workqueue_status_history
  for select to authenticated
  using (
    account_id in (select au.account_id from public.account_users au where au.user_id = auth.uid())
  );

create or replace function public.log_workqueue_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.workqueue_status_history (workqueue_id, account_id, identifier, from_status_id, to_status_id, changed_by)
    values (new.id::text, new.account_id, new.identifier, null, new.status_id, auth.uid());
  elsif new.status_id is distinct from old.status_id then
    insert into public.workqueue_status_history (workqueue_id, account_id, identifier, from_status_id, to_status_id, changed_by)
    values (new.id::text, new.account_id, new.identifier, old.status_id, new.status_id, auth.uid());
  end if;
  return null;
end;
$$;

drop trigger if exists workqueue_status_history_trg on public.workqueue;
create trigger workqueue_status_history_trg
  after insert or update of status_id on public.workqueue
  for each row execute function public.log_workqueue_status_change();

-- Seed one entry per existing item with its current status (earlier changes weren't recorded).
insert into public.workqueue_status_history (workqueue_id, account_id, identifier, from_status_id, to_status_id, changed_at)
select w.id::text, w.account_id, w.identifier, null, w.status_id, coalesce(w.last_updated_at, now())
from public.workqueue w
where not exists (
  select 1 from public.workqueue_status_history h where h.workqueue_id = w.id::text
);
