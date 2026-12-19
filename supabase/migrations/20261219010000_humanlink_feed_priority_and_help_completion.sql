-- HumanLink: helper-confirmed delivery closes an accepted request.
create or replace function public.complete_help_request(p_request_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  update public.help_requests
     set status = 'completed'
   where id = p_request_id
     and helper_id = auth.uid()
     and status = 'accepted';

  if not found then
    raise exception 'Only the assigned helper can confirm delivery for an accepted request';
  end if;

  return true;
end;
$$;

revoke all on function public.complete_help_request(uuid) from public, anon;
grant execute on function public.complete_help_request(uuid) to authenticated;
