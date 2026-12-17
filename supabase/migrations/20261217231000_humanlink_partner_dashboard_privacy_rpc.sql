-- Expose partner reporting through a privacy-filtered RPC rather than exposing referred-user IDs.
drop policy if exists "Partners read own referrals" on public.humanlink_partner_referrals;
create policy "Admins read partner referrals" on public.humanlink_partner_referrals
  for select to authenticated
  using (private.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "Partners read own commissions" on public.humanlink_partner_commissions;
create policy "Admins read partner commissions" on public.humanlink_partner_commissions
  for select to authenticated
  using (private.has_role((select auth.uid()), 'admin'::public.app_role));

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
  if not found then
    return jsonb_build_object('has_application', false);
  end if;

  select jsonb_build_object(
    'has_application', true,
    'profile', jsonb_build_object(
      'status', v_profile.status,
      'referral_code', case when v_profile.status = 'active' then v_profile.referral_code else null end,
      'application_note', v_profile.application_note,
      'created_at', v_profile.created_at,
      'reviewed_at', v_profile.reviewed_at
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
        where partner_user_id = v_user
        order by created_at desc limit 50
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
        where partner_user_id = v_user
        order by requested_at desc limit 20
      ) p
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;
revoke all on function public.get_humanlink_partner_dashboard() from public, anon;
grant execute on function public.get_humanlink_partner_dashboard() to authenticated;
