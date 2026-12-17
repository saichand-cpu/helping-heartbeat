-- Accept both legacy JWT role claims and the claims JSON used by newer Supabase API keys.
-- Keep the service-role-only boundary while remaining compatible with both key formats.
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
  v_request_role text;
begin
  v_request_role := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  );

  if v_request_role <> 'service_role' then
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
