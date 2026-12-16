-- Atomic Razorpay webhook event claiming.
-- Only the backend service role may claim events. A processed or currently
-- processing event is never run twice; failed events may be retried by Razorpay.
create or replace function public.claim_razorpay_webhook_event(
  _event_id text,
  _event_name text,
  _subscription_id text,
  _payload_hash text
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_status text;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'Service role only';
  end if;

  insert into public.razorpay_webhook_events (
    event_id, event_name, subscription_id, payload_hash, status, attempt_count, received_at
  ) values (
    _event_id, _event_name, _subscription_id, _payload_hash, 'processing', 1, now()
  )
  on conflict (event_id) do nothing;

  if found then
    return true;
  end if;

  select status into v_status
  from public.razorpay_webhook_events
  where event_id = _event_id
  for update;

  if v_status = 'failed' then
    update public.razorpay_webhook_events
    set status = 'processing',
        attempt_count = attempt_count + 1,
        payload_hash = _payload_hash,
        event_name = _event_name,
        subscription_id = _subscription_id,
        last_error = null,
        received_at = now()
    where event_id = _event_id;
    return true;
  end if;

  return false;
end;
$$;

revoke all on function public.claim_razorpay_webhook_event(text,text,text,text) from public, anon, authenticated;
grant execute on function public.claim_razorpay_webhook_event(text,text,text,text) to service_role;
