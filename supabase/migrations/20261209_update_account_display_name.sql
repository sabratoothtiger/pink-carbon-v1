-- Lets an account admin rename their account (accounts.display_name only).
create or replace function public.update_account_display_name(p_account_id bigint, p_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_name is null or btrim(p_name) = '' or char_length(btrim(p_name)) > 100 then
    raise exception 'invalid name';
  end if;
  if not exists (
    select 1 from public.account_users
    where account_id = p_account_id and user_id = auth.uid() and role = 'admin'
  ) then
    raise exception 'not authorized';
  end if;
  update public.accounts set display_name = btrim(p_name) where id = p_account_id;
end;
$$;

revoke all on function public.update_account_display_name(bigint, text) from public, anon;
grant execute on function public.update_account_display_name(bigint, text) to authenticated;
