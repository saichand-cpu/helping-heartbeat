-- Return only the signed-in partner's own payout UPI destination in their dashboard.
create or replace function public.get_humanlink_partner_dashboard()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_user uuid := auth.uid();
  v_profile public.humanlink_partner_profiles;
  v_result jsonb;
begin
  if v_user is null then raise exception 'Sign in required'; end if;
  select * into v_profile from public.humanlink_partner_profiles where user_id = v_user;
  if not found then return jsonb_build_object('has_application', false); end if;

  select jsonb_build_object(
    'has_application', true,
    'profile', jsonb_build_object(
      'status', v_profile.status,
      'referral_code', case when v_profile.status = 'active' then v_profile.referral_code else null end,
      'application_note', v_profile.application_note,
      'created_at', v_profile.created_at,
      'reviewed_at', v_profile.reviewed_at,
      'payout_upi_id', v_profile.payout_upi_id
    ),
    'referral_count', (
      select count(*) from public.humanlink_partner_referrals r where r.partner_user_id = v_user
    ),
    'commission_totals', jsonb_build_object(
      'pending_paise', coalesce((select sum(c.commission_amount_paise) from public.humanlink_partner_commissions c where c.partner_user_id=v_user and c.status='pending'),0),
      'approved_paise', coalesce((select sum(c.commission_amount_paise) from public.humanlink_partner_commissions c where c.partner_user_id=v_user and c.status='approved' and c.available_at <= now()),0),
      'requested_paise', coalesce((select sum(c.commission_amount_paise) from public.humanlink_partner_commissions c where c.partner_user_id=v_user and c.status='requested'),0),
      'paid_paise', coalesce((select sum(c.commission_amount_paise) from public.humanlink_partner_commissions c where c.partner_user_id=v_user and c.status='paid'),0)
    ),
    'commissions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'plan_name', c.plan_name, 'gross_amount_paise', c.gross_amount_paise,
        'commission_amount_paise', c.commission_amount_paise, 'status', c.status,
        'available_at', c.available_at, 'created_at', c.created_at, 'paid_at', c.paid_at
      ) order by c.created_at desc)
      from (
        select * from public.humanlink_partner_commissions
        where partner_user_id = v_user order by created_at desc limit 50
      ) c
    ), '[]'::jsonb),
    'payout_requests', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'amount_paise', p.amount_paise, 'status', p.status,
        'partner_note', p.partner_note, 'admin_note', p.admin_note,
        'payout_reference', p.payout_reference, 'requested_at', p.requested_at, 'paid_at', p.paid_at
      ) order by p.requested_at desc)
      from (
        select * from public.humanlink_partner_payout_requests
        where partner_user_id = v_user order by requested_at desc limit 20
      ) p
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;
revoke all on function public.get_humanlink_partner_dashboard() from public, anon;
grant execute on function public.get_humanlink_partner_dashboard() to authenticated;

-- Make the payout destination explicit in the admin-visible note as a fallback display
-- while retaining the immutable payout_upi_id snapshot in its dedicated column.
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
  v_note text;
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

  v_note := 'UPI: ' || v_upi || case when nullif(trim(_partner_note), '') is null then '' else E'\n' || left(trim(_partner_note), 400) end;
  insert into public.humanlink_partner_payout_requests(
    partner_user_id, amount_paise, partner_note, payout_upi_id
  ) values (v_user, v_amount, left(v_note, 500), v_upi)
  returning id into v_request;

  update public.humanlink_partner_commissions
    set status = 'requested', payout_request_id = v_request
    where partner_user_id = v_user and status = 'approved' and available_at <= now();
  return query select v_request, v_amount;
end;
$$;
revoke all on function public.request_humanlink_partner_payout(text) from public, anon;
grant execute on function public.request_humanlink_partner_payout(text) to authenticated;
