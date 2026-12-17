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
set payment_provider = case when country_code = 'IN' then 'razorpay' else 'not_configured' end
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
          coalesce(sum(commission_amount_paise),0)::bigint as amount_minor
        from public.humanlink_partner_commissions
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
    (_subscriptions_enabled and (_legal_review_status <> 'approved' or _payment_provider_status <> 'approved' or _privacy_review_status <> 'approved'))
    or (_partner_payouts_enabled and (_legal_review_status <> 'approved' or _payout_provider_status <> 'approved' or _privacy_review_status <> 'approved'))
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
revoke all on function public.admin_update_humanlink_global_market(text,boolean,boolean,boolean,text,text,text,text,text,text[],text) from public, anon;
grant execute on function public.admin_update_humanlink_global_market(text,boolean,boolean,boolean,text,text,text,text,text,text[],text) to authenticated;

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
