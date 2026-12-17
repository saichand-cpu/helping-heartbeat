-- HumanLink partner payouts: collect a UPI ID and snapshot it on each payout request.
-- Only the partner and admins can read the destination. Never collect UPI PINs or OTPs.

alter table public.humanlink_partner_profiles
  add column if not exists payout_upi_id text;

alter table public.humanlink_partner_payout_requests
  add column if not exists payout_upi_id text;

create or replace function public.save_humanlink_partner_upi(_upi_id text)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_user uuid := auth.uid();
  v_upi text := lower(trim(coalesce(_upi_id, '')));
begin
  if v_user is null then raise exception 'Sign in required'; end if;
  if not exists (
    select 1 from public.humanlink_partner_profiles
    where user_id = v_user and status = 'active'
  ) then raise exception 'An approved active partner account is required'; end if;
  if length(v_upi) < 5 or length(v_upi) > 100
     or v_upi !~ '^[a-z0-9][a-z0-9._-]{1,63}@[a-z][a-z0-9.-]{1,31}$' then
    raise exception 'Enter a valid UPI ID, for example name@bank';
  end if;

  update public.humanlink_partner_profiles
    set payout_upi_id = v_upi
    where user_id = v_user;
  return found;
end;
$$;
revoke all on function public.save_humanlink_partner_upi(text) from public, anon;
grant execute on function public.save_humanlink_partner_upi(text) to authenticated;

create or replace function public.request_humanlink_partner_payout(_partner_note text default null)
returns table (request_id uuid, amount_paise bigint)
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_user uuid := auth.uid();
  v_amount bigint;
  v_request uuid;
  v_upi text;
begin
  if v_user is null then raise exception 'Sign in required'; end if;
  select payout_upi_id into v_upi
    from public.humanlink_partner_profiles
    where user_id = v_user and status = 'active'
    for update;
  if not found then raise exception 'Active partner account required'; end if;
  if nullif(trim(v_upi), '') is null then
    raise exception 'Save and verify your UPI ID before requesting a payout';
  end if;

  perform 1 from public.humanlink_partner_commissions
    where partner_user_id = v_user and status = 'approved' and available_at <= now()
    for update;
  select coalesce(sum(commission_amount_paise), 0)::bigint into v_amount
    from public.humanlink_partner_commissions
    where partner_user_id = v_user and status = 'approved' and available_at <= now();

  if v_amount < 50000 then raise exception 'Minimum payout request is ₹500'; end if;

  insert into public.humanlink_partner_payout_requests(
    partner_user_id, amount_paise, partner_note, payout_upi_id
  ) values (
    v_user, v_amount, left(nullif(trim(_partner_note), ''), 500), v_upi
  ) returning id into v_request;

  update public.humanlink_partner_commissions
    set status = 'requested', payout_request_id = v_request
    where partner_user_id = v_user and status = 'approved' and available_at <= now();

  return query select v_request, v_amount;
end;
$$;
revoke all on function public.request_humanlink_partner_payout(text) from public, anon;
grant execute on function public.request_humanlink_partner_payout(text) to authenticated;
