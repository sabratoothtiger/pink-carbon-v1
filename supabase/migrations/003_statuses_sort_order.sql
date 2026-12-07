-- Explicit display order for statuses (ids/categories don't reflect the workflow).
-- Gaps of 10 leave room to insert new statuses later.
alter table public.statuses add column if not exists sort_order integer;

update public.statuses set sort_order = case id
  when 1  then 10   -- Received
  when 2  then 20   -- Preparing
  when 3  then 30   -- Awaiting Information
  when 4  then 40   -- Reviewing
  when 5  then 50   -- Extended
  when 7  then 60   -- Ready to be Packaged
  when 6  then 70   -- Mailed for Review
  when 10 then 100  -- Completed
end;

-- Anything not listed above (future statuses) sorts after Completed until given a position.
update public.statuses set sort_order = 1000 + id where sort_order is null;
