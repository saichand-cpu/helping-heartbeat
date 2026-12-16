-- Secure helper-offer submission and make requester decisions atomic.
-- The RPC runs as the caller and remains subject to the table RLS policies.

drop policy if exists "Helpers create their own offers" on public.request_offers;
create policy "Helpers offer on open requests"
on public.request_offers
for insert
to authenticated
with check (
  helper_id = (select auth.uid())
  and exists (
    select 1
    from public.help_requests hr
    where hr.id = request_id
      and hr.status = 'open'
      and hr.requester_id <> (select auth.uid())
  )
);

drop policy if exists "Owner or helper update" on public.request_offers;
create policy "Request owners manage offers"
on public.request_offers
for update
to authenticated
using (
  exists (
    select 1 from public.help_requests hr
    where hr.id = request_id
      and hr.requester_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.help_requests hr
    where hr.id = request_id
      and hr.requester_id = (select auth.uid())
  )
);

create policy "Helpers can withdraw their pending offers"
on public.request_offers
for update
to authenticated
using (
  helper_id = (select auth.uid())
  and status = 'pending'
)
with check (
  helper_id = (select auth.uid())
  and status = 'withdrawn'
);

create or replace function public.respond_to_help_offer(
  p_offer_id uuid,
  p_decision text
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_request_id uuid;
  v_helper_id uuid;
  v_requester_id uuid;
  v_request_status public.request_status;
  v_offer_status public.offer_status;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;

  if p_decision not in ('accepted', 'declined') then
    raise exception 'Decision must be accepted or declined';
  end if;

  -- Read the offer to identify its parent request, then lock rows in a
  -- consistent order so competing decisions cannot assign two helpers.
  select request_id, helper_id
    into v_request_id, v_helper_id
  from public.request_offers
  where id = p_offer_id;

  if not found then
    raise exception 'Offer not found';
  end if;

  select requester_id, status
    into v_requester_id, v_request_status
  from public.help_requests
  where id = v_request_id
  for update;

  if not found or v_requester_id <> (select auth.uid()) then
    raise exception 'Only the requester can respond to offers';
  end if;

  select status
    into v_offer_status
  from public.request_offers
  where id = p_offer_id
    and request_id = v_request_id
  for update;

  if not found or v_offer_status <> 'pending' then
    raise exception 'This offer is no longer pending';
  end if;

  if p_decision = 'declined' then
    update public.request_offers
      set status = 'declined'
    where id = p_offer_id
      and status = 'pending';

    return jsonb_build_object('decision', 'declined', 'request_id', v_request_id);
  end if;

  if v_request_status <> 'open' then
    raise exception 'This request is no longer open';
  end if;

  update public.help_requests
    set status = 'accepted',
        helper_id = v_helper_id
  where id = v_request_id
    and requester_id = (select auth.uid())
    and status = 'open'
    and helper_id is null;

  if not found then
    raise exception 'Another helper has already been assigned';
  end if;

  update public.request_offers
    set status = 'accepted'
  where id = p_offer_id
    and request_id = v_request_id
    and status = 'pending';

  if not found then
    raise exception 'Offer changed before it could be accepted';
  end if;

  update public.request_offers
    set status = 'declined'
  where request_id = v_request_id
    and id <> p_offer_id
    and status = 'pending';

  return jsonb_build_object(
    'decision', 'accepted',
    'request_id', v_request_id,
    'helper_id', v_helper_id
  );
end;
$$;

revoke all on function public.respond_to_help_offer(uuid, text) from public, anon;
grant execute on function public.respond_to_help_offer(uuid, text) to authenticated;
