-- Admin-only partner applicant directory and applicant-visible unique codes.
create or replace function public.admin_list_humanlink_partners()
returns table (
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
as $$
begin
  if auth.uid() is null or not private.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Admin access required';
  end if;
  return query
  select hp.user_id, hp.referral_code, hp.status, hp.application_note, hp.created_at, hp.reviewed_at,
         hp.payout_upi_id, coalesce(pr.full_name, au.raw_user_meta_data->>'full_name', ''),
         au.email, coalesce(au.phone, au.raw_user_meta_data->>'phone'),
         pr.country, pr.state, pr.city, pr.profession, pr.account_type, pr.org_type,
         pr.bio, pr.website_url, pr.skills, pr.languages,
         (select count(*) from public.humanlink_partner_referrals r where r.partner_user_id=hp.user_id),
         coalesce((select sum(c.commission_amount_paise) from public.humanlink_partner_commissions c where c.partner_user_id=hp.user_id),0)::bigint,
         coalesce((select sum(c.commission_amount_paise) from public.humanlink_partner_commissions c where c.partner_user_id=hp.user_id and c.status='paid'),0)::bigint
  from public.humanlink_partner_profiles hp
  left join public.profiles pr on pr.id=hp.user_id
  left join auth.users au on au.id=hp.user_id
  order by hp.created_at desc;
end;
$$;
revoke all on function public.admin_list_humanlink_partners() from public, anon;
grant execute on function public.admin_list_humanlink_partners() to authenticated;

create or replace function public.get_my_humanlink_partner_code()
returns text
language sql
security definer
set search_path = pg_catalog, public
as $$
  select referral_code
  from public.humanlink_partner_profiles
  where user_id = auth.uid();
$$;
revoke all on function public.get_my_humanlink_partner_code() from public, anon;
grant execute on function public.get_my_humanlink_partner_code() to authenticated;
