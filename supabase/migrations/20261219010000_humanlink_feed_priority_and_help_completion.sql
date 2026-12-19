-- HumanLink: helper-confirmed delivery closes an accepted request.
-- Keep this as SECURITY INVOKER and constrain helper updates with RLS + trigger.
create or replace function public.guard_helper_request_completion()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if (select auth.uid()) is not null
     and old.helper_id = (select auth.uid())
     and old.status = 'accepted' then
    if new.status <> 'completed'
       or (to_jsonb(new) - 'status') is distinct from (to_jsonb(old) - 'status') then
      raise exception 'Assigned helpers may only mark an accepted request completed';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_helper_request_completion on public.help_requests;
create trigger guard_helper_request_completion
before update on public.help_requests
for each row execute function public.guard_helper_request_completion();

drop policy if exists "Assigned helpers complete accepted requests" on public.help_requests;
create policy "Assigned helpers complete accepted requests"
on public.help_requests
for update
to authenticated
using (
  helper_id = (select auth.uid())
  and status = 'accepted'
)
with check (
  helper_id = (select auth.uid())
  and status = 'completed'
);

create or replace function public.complete_help_request(p_request_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;

  update public.help_requests
     set status = 'completed'
   where id = p_request_id
     and helper_id = (select auth.uid())
     and status = 'accepted';

  if not found then
    raise exception 'Only the assigned helper can confirm delivery for an accepted request';
  end if;

  return true;
end;
$$;

revoke all on function public.guard_helper_request_completion() from public, anon, authenticated;
revoke all on function public.complete_help_request(uuid) from public, anon;
grant execute on function public.complete_help_request(uuid) to authenticated;
