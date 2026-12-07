-- Customer-facing status lookups (get_status_by_identifier) read this view, so apply the
-- organization's status overrides here. Same columns/types as before, so CREATE OR REPLACE
-- keeps the view's existing grants and options.
create or replace view public.workqueue_external_view as
select t.subdomain as company,
    w.return_year as year,
    w.identifier,
    w.external_queue_position,
    coalesce(nullif(btrim(t.status_overrides -> (s.id::text) ->> 'name_external'), ''), s.name_external) as status,
    coalesce(nullif(btrim(t.status_overrides -> (s.id::text) ->> 'description'), ''), s.description_external) as status_description
  from workqueue w
    join statuses s on w.status_id = s.id
    join accounts t on w.account_id = t.id;
