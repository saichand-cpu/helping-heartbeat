-- Fix Partner Operations admin RPC: auth.users.email is varchar while the
-- TABLE return contract declares email as text. Cast explicitly so RETURN QUERY
-- returns the exact declared column type.
create or replace function public.admin_list_humanlink_partners()
returns table(
  user_id uuid,
  referral_code text,
  status text,
  application_note text,
  created_at timestamptz,
  reviewed_at timestamptz,
  payout_upi_id text,
  full_name text,
  email text,
  phone text,
  country text,
  state text,
  city text,
  profession text,
  account_type text,
  org_type text,
  bio text,
  website_url text,
  skills text[],
  languages text[],
  referred_count bigint,
  commission_total_paise bigint,
  commission_paid_paise bigint
)
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $function$
begin
  if auth.uid() is null or not private.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Admin access required';
  end if;

  return query
  select
    hp.user_id,
    hp.referral_code,
    hp.status,
    hp.application_note,
    hp.created_at,
    hp.reviewed_at,
    hp.payout_upi_id,
    coalesce(pr.full_name, au.raw_user_meta_data->>'full_name', '')::text,
    au.email::text,
    coalesce(au.phone, au.raw_user_meta_data->>'phone')::text,
    pr.country::text,
    pr.state::text,
    pr.city::text,
    pr.profession::text,
    pr.account_type::text,
    pr.org_type::text,
    pr.bio::text,
    pr.website_url::text,
    pr.skills::text[],
    pr.languages::text[],
    (select count(*)::bigint from public.humanlink_partner_referrals r where r.partner_user_id = hp.user_id),
    coalesce((select sum(c.commission_amount_paise) from public.humanlink_partner_commissions c where c.partner_user_id = hp.user_id), 0)::bigint,
    coalesce((select sum(c.commission_amount_paise) from public.humanlink_partner_commissions c where c.partner_user_id = hp.user_id and c.status = 'paid'), 0)::bigint
  from public.humanlink_partner_profiles hp
  left join public.profiles pr on pr.id = hp.user_id
  left join auth.users au on au.id = hp.user_id
  order by hp.created_at desc;
end;
$function$;

revoke all on function public.admin_list_humanlink_partners() from public, anon;
grant execute on function public.admin_list_humanlink_partners() to authenticated;
