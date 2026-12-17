-- Global operations, market activation gates, and localized subscription catalogue.
-- International checkout and payouts remain off until evidence-backed reviews are approved.
alter table public.humanlink_global_markets
  add column if not exists payment_provider_status text not null default 'pending'
    check (payment_provider_status in ('pending','in_review','approved','blocked')),
  add column if not exists payout_provider_status text not null default 'pending'
    check (payout_provider_status in ('pending','in_review','approved','blocked')),
  add column if not exists privacy_review_status text not null default 'pending'
    check (privacy_review_status in ('pending','in_review','approved','blocked')),
  add column if not exists payment_provider text not null default 'not_configured',
  add column if not exists payout_provider text not null default 'not_configured',
  add column if not exists checkout_integration_ready boolean not null default false,
  add column if not exists payout_integration_ready boolean not null default false,
  add column if not exists supported_languages text[] not null default array['en']::text[];

-- Keep review evidence private; the market registry is publicly readable for signup metadata.
create table if not exists private.humanlink_global_market_review_notes (
  country_code text primary key references public.humanlink_global_markets(country_code) on delete cascade,
  notes text not null default '',
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
revoke all on private.humanlink_global_market_review_notes from public, anon, authenticated;

update public.humanlink_global_markets
set payment_provider = case when country_code = 'IN' then 'razorpay' else 'not_configured' end,
    payout_provider = case when country_code = 'IN' then 'manual_upi_bank' else 'not_configured' end,
    checkout_integration_ready = (country_code = 'IN'),
    payout_integration_ready = (country_code = 'IN')
where payment_provider = 'not_configured';

create table if not exists public.humanlink_market_plan_prices (
  id uuid primary key default gen_random_uuid(),
  country_code text not null references public.humanlink_global_markets(country_code) on delete cascade,
  plan_key text not null,
  plan_name text not null,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  amount_minor bigint,
  billing_interval text not null default 'month' check (billing_interval in ('month','year')),
  tax_inclusive boolean,
  status text not null default 'draft' check (status in ('draft','review','approved','live','blocked')),
  provider_plan_reference text,
  evidence_url text,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  unique(country_code, plan_key),
  check (amount_minor is null or amount_minor > 0)
);
alter table public.humanlink_market_plan_prices enable row level security;
revoke all on public.humanlink_market_plan_prices from public, anon, authenticated;
grant select on public.humanlink_market_plan_prices to anon, authenticated;
drop policy if exists "Public can read live market prices" on public.humanlink_market_plan_prices;
create policy "Public can read live market prices"
on public.humanlink_market_plan_prices for select to anon, authenticated
using (status = 'live');
drop policy if exists "Admins can read all market prices" on public.humanlink_market_plan_prices;
create policy "Admins can read all market prices"
on public.humanlink_market_plan_prices for select to authenticated
using (private.has_role((select auth.uid()), 'admin'::public.app_role));

insert into public.humanlink_market_plan_prices
(country_code,plan_key,plan_name,currency,amount_minor,billing_interval,status)
select 'IN',
  case p.name
    when 'HumanLink Plus' then 'plus'
    when 'HumanLink Creator' then 'creator'
    when 'HumanLink Volunteer Plus' then 'volunteer'
    when 'HumanLink Professional' then 'professional'
    when 'HumanLink Pro' then 'pro'
    when 'HumanLink NGO' then 'ngo'
    when 'HumanLink Business Starter' then 'business'
    when 'HumanLink Business Growth' then 'business_growth'
    when 'HumanLink Business Pro' then 'business_pro'
    when 'HumanLink Healthcare Partner' then 'healthcare'
    when 'HumanLink Education Partner' then 'education'
    when 'HumanLink CSR Partner' then 'csr'
    else null
  end,
  p.name,p.currency,p.price_cents,p.interval,'approved'
from public.premium_plans p
where p.is_active = true and p.currency = 'INR'
  and p.name in (
    'HumanLink Plus','HumanLink Creator','HumanLink Volunteer Plus','HumanLink Professional',
    'HumanLink Pro','HumanLink NGO','HumanLink Business Starter','HumanLink Business Growth',
    'HumanLink Business Pro','HumanLink Healthcare Partner','HumanLink Education Partner','HumanLink CSR Partner'
  )
on conflict (country_code,plan_key) do update set
  plan_name=excluded.plan_name,currency=excluded.currency,amount_minor=excluded.amount_minor,
  billing_interval=excluded.billing_interval,updated_at=now();


-- Separate multi-currency commission ledger. Existing India commissions remain in the INR/paise ledger.
create table if not exists public.humanlink_partner_global_commissions (
  id uuid primary key default gen_random_uuid(),
  partner_user_id uuid not null references public.humanlink_partner_profiles(user_id) on delete restrict,
  referred_user_id uuid not null references auth.users(id) on delete cascade,
  payment_id uuid not null unique references public.payments(id) on delete restrict,
  plan_name text not null,
  gross_amount_minor bigint not null check (gross_amount_minor > 0),
  commission_rate numeric(5,4) not null default 0.2000 check (commission_rate > 0 and commission_rate <= 0.5),
  commission_amount_minor bigint not null check (commission_amount_minor > 0),
  currency text not null check (currency in ('AED','GBP','USD','CAD','AUD')),
  status text not null default 'pending' check (status in ('pending','approved','requested','paid','reversed')),
  available_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  unique(referred_user_id)
);
alter table public.humanlink_partner_global_commissions enable row level security;
revoke all on public.humanlink_partner_global_commissions from public, anon, authenticated;
grant select on public.humanlink_partner_global_commissions to authenticated;
drop policy if exists "Partners read own global commissions" on public.humanlink_partner_global_commissions;
create policy "Partners read own global commissions" on public.humanlink_partner_global_commissions
  for select to authenticated
  using (partner_user_id = (select auth.uid()) or private.has_role((select auth.uid()), 'admin'::public.app_role));


-- Extend the partner dashboard without exposing another partner's records.
create or replace function public.get_humanlink_partner_dashboard()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $function$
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
    'referral_count', (select count(*) from public.humanlink_partner_referrals r where r.partner_user_id = v_user),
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
      from (select * from public.humanlink_partner_commissions where partner_user_id=v_user order by created_at desc limit 50) c
    ), '[]'::jsonb),
    'global_commission_totals', coalesce((
      select jsonb_agg(jsonb_build_object('currency',g.currency,'status',g.status,'commission_count',g.commission_count,'amount_minor',g.amount_minor) order by g.currency,g.status)
      from (
        select currency,status,count(*)::bigint as commission_count,coalesce(sum(commission_amount_minor),0)::bigint as amount_minor
        from public.humanlink_partner_global_commissions
        where partner_user_id=v_user
        group by currency,status
      ) g
    ), '[]'::jsonb),
    'global_commissions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',c.id,'plan_name',c.plan_name,'gross_amount_minor',c.gross_amount_minor,
        'commission_amount_minor',c.commission_amount_minor,'currency',c.currency,
        'status',c.status,'available_at',c.available_at,'created_at',c.created_at,'paid_at',c.paid_at
      ) order by c.created_at desc)
      from (select * from public.humanlink_partner_global_commissions where partner_user_id=v_user order by created_at desc limit 50) c
    ), '[]'::jsonb),
    'payout_requests', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'amount_paise', p.amount_paise, 'status', p.status,
        'partner_note', p.partner_note, 'admin_note', p.admin_note,
        'payout_reference', p.payout_reference, 'requested_at', p.requested_at, 'paid_at', p.paid_at
      ) order by p.requested_at desc)
      from (select * from public.humanlink_partner_payout_requests where partner_user_id=v_user order by requested_at desc limit 20) p
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$function$;

-- Keep the existing INR ledger from accidentally treating a foreign-currency amount as paise.
create or replace function private.create_humanlink_partner_commission()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $function$
declare
  v_partner uuid;
  v_commission bigint;
begin
  if new.status is distinct from 'paid' or old.status = 'paid'
     or new.user_id is null or new.plan_id is null
     or new.amount is null or new.amount <= 0
     or new.plan_name not like 'HumanLink %'
     or new.currency <> 'INR' then
    return new;
  end if;
  select r.partner_user_id into v_partner
    from public.humanlink_partner_referrals r
    join public.humanlink_partner_profiles p on p.user_id = r.partner_user_id
    where r.referred_user_id = new.user_id and p.status = 'active';
  if v_partner is null then return new; end if;
  if exists (select 1 from public.humanlink_partner_commissions where referred_user_id = new.user_id)
     or exists (select 1 from public.humanlink_partner_global_commissions where referred_user_id = new.user_id) then
    return new;
  end if;
  v_commission := floor(new.amount::numeric * 0.20)::bigint;
  if v_commission <= 0 then return new; end if;
  insert into public.humanlink_partner_commissions (
    partner_user_id, referred_user_id, payment_id, plan_name,
    gross_amount_paise, commission_rate, commission_amount_paise, available_at
  ) values (
    v_partner, new.user_id, new.id, new.plan_name,
    new.amount, 0.2000, v_commission, now() + interval '7 days'
  ) on conflict (referred_user_id) do nothing;
  return new;
end;
$function$;
revoke all on function private.create_humanlink_partner_commission() from public, anon, authenticated;

create or replace function private.create_humanlink_global_partner_commission()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $function$
declare
  v_partner uuid;
  v_commission bigint;
begin
  if new.status is distinct from 'paid' or old.status = 'paid'
     or new.user_id is null or new.plan_id is null
     or new.amount is null or new.amount <= 0
     or new.plan_name not like 'HumanLink %'
     or new.currency not in ('AED','GBP','USD','CAD','AUD') then
    return new;
  end if;
  select r.partner_user_id into v_partner
    from public.humanlink_partner_referrals r
    join public.humanlink_partner_profiles p on p.user_id = r.partner_user_id
    where r.referred_user_id = new.user_id and p.status = 'active';
  if v_partner is null then return new; end if;
  v_commission := floor(new.amount::numeric * 0.20)::bigint;
  if v_commission <= 0 then return new; end if;
  insert into public.humanlink_partner_global_commissions (
    partner_user_id,referred_user_id,payment_id,plan_name,
    gross_amount_minor,commission_rate,commission_amount_minor,currency,available_at
  ) values (
    v_partner,new.user_id,new.id,new.plan_name,
    new.amount,0.2000,v_commission,new.currency,now() + interval '7 days'
  ) on conflict (referred_user_id) do nothing;
  return new;
end;
$function$;
revoke all on function private.create_humanlink_global_partner_commission() from public, anon, authenticated;
drop trigger if exists humanlink_create_global_partner_commission_after_payment on public.payments;
create trigger humanlink_create_global_partner_commission_after_payment
  after update of status on public.payments
  for each row execute function private.create_humanlink_global_partner_commission();

create or replace function public.admin_humanlink_global_overview()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare v_result jsonb;
begin
  if auth.uid() is null or not private.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Admin access required';
  end if;

  select jsonb_build_object(
    'markets', coalesce((select jsonb_agg(to_jsonb(m) || jsonb_build_object('launch_notes',n.notes) order by m.country_code) from public.humanlink_global_markets m left join private.humanlink_global_market_review_notes n using (country_code)), '[]'::jsonb),
    'revenue', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.country_code,x.currency)
      from (
        select case
          when upper(coalesce(pr.country,'')) in ('IN','INDIA') then 'IN'
          when upper(coalesce(pr.country,'')) in ('AE','UAE','UNITED ARAB EMIRATES') then 'AE'
          when upper(coalesce(pr.country,'')) in ('GB','UK','UNITED KINGDOM') then 'GB'
          when upper(coalesce(pr.country,'')) in ('US','USA','UNITED STATES') then 'US'
          when upper(coalesce(pr.country,'')) in ('CA','CANADA') then 'CA'
          when upper(coalesce(pr.country,'')) in ('AU','AUSTRALIA') then 'AU'
          else 'UNASSIGNED' end as country_code,
          p.currency, count(*)::bigint as paid_payments,
          coalesce(sum(p.amount),0)::bigint as gross_amount_minor,
          max(p.created_at) as last_payment_at
        from public.payments p
        left join public.profiles pr on pr.id = p.user_id
        where p.status = 'paid'
        group by 1,p.currency
      ) x
    ), '[]'::jsonb),
    'subscriptions', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.country_code)
      from (
        select case
          when upper(coalesce(pr.country,'')) in ('IN','INDIA') then 'IN'
          when upper(coalesce(pr.country,'')) in ('AE','UAE','UNITED ARAB EMIRATES') then 'AE'
          when upper(coalesce(pr.country,'')) in ('GB','UK','UNITED KINGDOM') then 'GB'
          when upper(coalesce(pr.country,'')) in ('US','USA','UNITED STATES') then 'US'
          when upper(coalesce(pr.country,'')) in ('CA','CANADA') then 'CA'
          when upper(coalesce(pr.country,'')) in ('AU','AUSTRALIA') then 'AU'
          else 'UNASSIGNED' end as country_code,
          count(*)::bigint as active_subscriptions
        from public.subscriptions s
        left join public.profiles pr on pr.id = s.user_id
        where s.status = 'active' and coalesce(s.expires_at,s.current_period_end) > now()
        group by 1
      ) x
    ), '[]'::jsonb),
    'commissions', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.currency,x.status)
      from (
        select currency,status,count(*)::bigint as commission_count,
          coalesce(sum(amount_minor),0)::bigint as amount_minor
        from (
          select currency,status,commission_amount_paise as amount_minor from public.humanlink_partner_commissions
          union all
          select currency,status,commission_amount_minor as amount_minor from public.humanlink_partner_global_commissions
        ) c
        where status in ('pending','approved','requested')
        group by currency,status
      ) x
    ), '[]'::jsonb),
    'prices', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.country_code,x.plan_key)
      from (
        select country_code,plan_key,plan_name,currency,amount_minor,billing_interval,
          tax_inclusive,status,provider_plan_reference
        from public.humanlink_market_plan_prices
      ) x
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;
revoke all on function public.admin_humanlink_global_overview() from public, anon;
grant execute on function public.admin_humanlink_global_overview() to authenticated;

create or replace function public.admin_update_humanlink_global_market(
  _country_code text,
  _subscriptions_enabled boolean,
  _partner_payouts_enabled boolean,
  _organisation_verification_enabled boolean,
  _legal_review_status text,
  _payment_provider_status text,
  _payout_provider_status text,
  _privacy_review_status text,
  _payment_provider text,
  _payout_provider text,
  _supported_languages text[],
  _launch_notes text
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare v_country text := upper(trim(_country_code)); v_updated boolean;
begin
  if auth.uid() is null or not private.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Admin access required';
  end if;
  if _legal_review_status not in ('pending','in_review','approved','blocked')
     or _payment_provider_status not in ('pending','in_review','approved','blocked')
     or _payout_provider_status not in ('pending','in_review','approved','blocked')
     or _privacy_review_status not in ('pending','in_review','approved','blocked') then
    raise exception 'Invalid review status';
  end if;
  if v_country <> 'IN' and (
    (_subscriptions_enabled and (not (select checkout_integration_ready from public.humanlink_global_markets where country_code = v_country) or _legal_review_status <> 'approved' or _payment_provider_status <> 'approved' or _privacy_review_status <> 'approved' or lower(trim(coalesce(_payment_provider,''))) in ('','not_configured')))
    or (_partner_payouts_enabled and (not (select payout_integration_ready from public.humanlink_global_markets where country_code = v_country) or _legal_review_status <> 'approved' or _payout_provider_status <> 'approved' or _privacy_review_status <> 'approved' or lower(trim(coalesce(_payout_provider,''))) in ('','not_configured')))
    or (_organisation_verification_enabled and (_legal_review_status <> 'approved' or _privacy_review_status <> 'approved'))
  ) then
    raise exception 'Market cannot be activated until its legal, privacy and provider reviews are approved';
  end if;
  if (_legal_review_status = 'approved' or _payment_provider_status = 'approved'
      or _payout_provider_status = 'approved' or _privacy_review_status = 'approved')
      and (length(coalesce(_launch_notes,'')) < 20 or position('https://' in _launch_notes) = 0) then
    raise exception 'Add a review note and HTTPS evidence link before recording approval';
  end if;
  update public.humanlink_global_markets
  set subscriptions_enabled = _subscriptions_enabled,
      partner_payouts_enabled = _partner_payouts_enabled,
      organisation_verification_enabled = _organisation_verification_enabled,
      legal_review_status = _legal_review_status,
      payment_provider_status = _payment_provider_status,
      payout_provider_status = _payout_provider_status,
      privacy_review_status = _privacy_review_status,
      payment_provider = left(coalesce(nullif(trim(_payment_provider),''),'not_configured'),80),
      payout_provider = left(coalesce(nullif(trim(_payout_provider),''),'not_configured'),80),
      supported_languages = coalesce(_supported_languages,array['en']::text[]),
      updated_at = now()
  where country_code = v_country;
  v_updated := found;
  if not v_updated then return false; end if;
  insert into private.humanlink_global_market_review_notes(country_code,notes,updated_by,updated_at)
  values (v_country,left(coalesce(_launch_notes,''),2000),auth.uid(),now())
  on conflict(country_code) do update set notes=excluded.notes,updated_by=auth.uid(),updated_at=now();
  return true;
end;
$$;
revoke all on function public.admin_update_humanlink_global_market(text,boolean,boolean,boolean,text,text,text,text,text,text,text[],text) from public, anon;
grant execute on function public.admin_update_humanlink_global_market(text,boolean,boolean,boolean,text,text,text,text,text,text,text[],text) to authenticated;

create or replace function public.admin_upsert_humanlink_market_plan_price(
  _country_code text,
  _plan_key text,
  _plan_name text,
  _amount_minor bigint,
  _billing_interval text,
  _tax_inclusive boolean,
  _status text,
  _provider_plan_reference text,
  _evidence_url text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare v_market public.humanlink_global_markets%rowtype; v_id uuid;
begin
  if auth.uid() is null or not private.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Admin access required';
  end if;
  select * into v_market from public.humanlink_global_markets where country_code = upper(_country_code);
  if not found then raise exception 'Unknown market'; end if;
  if _amount_minor is null or _amount_minor <= 0 then raise exception 'Price must be greater than zero'; end if;
  if _status not in ('draft','review','approved','live','blocked') then raise exception 'Invalid price status'; end if;
  if _billing_interval not in ('month','year') then raise exception 'Invalid billing interval'; end if;
  if _status in ('approved','live') and (
    length(coalesce(_evidence_url,'')) < 12 or _evidence_url not like 'https://%'
  ) then raise exception 'Evidence URL is required for approved pricing';
  end if;
  if _status = 'live' and (
    not v_market.subscriptions_enabled or v_market.legal_review_status <> 'approved'
    or v_market.payment_provider_status <> 'approved' or v_market.privacy_review_status <> 'approved'
    or not v_market.checkout_integration_ready
    or lower(trim(v_market.payment_provider)) in ('','not_configured')
    or nullif(trim(_provider_plan_reference),'') is null
  ) then raise exception 'Live pricing requires an activated market, approved reviews and a provider plan reference';
  end if;
  insert into public.humanlink_market_plan_prices(
    country_code,plan_key,plan_name,currency,amount_minor,billing_interval,tax_inclusive,
    status,provider_plan_reference,evidence_url,updated_by,updated_at
  ) values (
    v_market.country_code,left(_plan_key,80),left(_plan_name,120),v_market.default_currency,
    _amount_minor,_billing_interval,_tax_inclusive,_status,
    nullif(trim(_provider_plan_reference),''),nullif(trim(_evidence_url),''),auth.uid(),now()
  )
  on conflict(country_code,plan_key) do update set
    plan_name=excluded.plan_name,currency=excluded.currency,amount_minor=excluded.amount_minor,
    billing_interval=excluded.billing_interval,tax_inclusive=excluded.tax_inclusive,
    status=excluded.status,provider_plan_reference=excluded.provider_plan_reference,
    evidence_url=excluded.evidence_url,updated_by=auth.uid(),updated_at=now()
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.admin_upsert_humanlink_market_plan_price(text,text,text,bigint,text,boolean,text,text,text) from public, anon;
grant execute on function public.admin_upsert_humanlink_market_plan_price(text,text,text,bigint,text,boolean,text,text,text) to authenticated;
