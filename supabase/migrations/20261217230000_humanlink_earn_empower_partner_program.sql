-- HumanLink Earn & Empower: ethical partner referrals and first-payment commissions.
-- Partners never earn for recruiting partners. Commissions arise only from a real,
-- verified subscription payment by a referred customer.

create table if not exists public.humanlink_partner_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  referral_code text not null unique,
  status text not null default 'pending' check (status in ('pending','active','rejected','suspended')),
  application_note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id)
);

create table if not exists public.humanlink_partner_referrals (
  id uuid primary key default gen_random_uuid(),
  partner_user_id uuid not null references public.humanlink_partner_profiles(user_id) on delete restrict,
  referred_user_id uuid not null unique references auth.users(id) on delete cascade,
  referral_code text not null,
  attributed_at timestamptz not null default now()
);

create table if not exists public.humanlink_partner_payout_requests (
  id uuid primary key default gen_random_uuid(),
  partner_user_id uuid not null references public.humanlink_partner_profiles(user_id) on delete restrict,
  amount_paise bigint not null check (amount_paise >= 50000),
  status text not null default 'requested' check (status in ('requested','paid','rejected')),
  partner_note text,
  admin_note text,
  payout_reference text,
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  paid_at timestamptz
);

create table if not exists public.humanlink_partner_commissions (
  id uuid primary key default gen_random_uuid(),
  partner_user_id uuid not null references public.humanlink_partner_profiles(user_id) on delete restrict,
  referred_user_id uuid not null references auth.users(id) on delete cascade,
  payment_id uuid not null unique references public.payments(id) on delete restrict,
  plan_name text not null,
  gross_amount_paise bigint not null check (gross_amount_paise > 0),
  commission_rate numeric(5,4) not null default 0.2000 check (commission_rate > 0 and commission_rate <= 0.5),
  commission_amount_paise bigint not null check (commission_amount_paise > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  status text not null default 'pending' check (status in ('pending','approved','requested','paid','reversed')),
  available_at timestamptz not null default (now() + interval '7 days'),
  payout_request_id uuid references public.humanlink_partner_payout_requests(id),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  unique (referred_user_id)
);

create index if not exists humanlink_partner_referrals_partner_idx
  on public.humanlink_partner_referrals(partner_user_id, attributed_at desc);
create index if not exists humanlink_partner_commissions_partner_status_idx
  on public.humanlink_partner_commissions(partner_user_id, status, available_at);
create index if not exists humanlink_partner_payouts_partner_idx
  on public.humanlink_partner_payout_requests(partner_user_id, requested_at desc);

alter table public.humanlink_partner_profiles enable row level security;
alter table public.humanlink_partner_referrals enable row level security;
alter table public.humanlink_partner_payout_requests enable row level security;
alter table public.humanlink_partner_commissions enable row level security;

revoke all on public.humanlink_partner_profiles, public.humanlink_partner_referrals,
  public.humanlink_partner_payout_requests, public.humanlink_partner_commissions
  from public, anon, authenticated;
grant select on public.humanlink_partner_profiles, public.humanlink_partner_referrals,
  public.humanlink_partner_payout_requests, public.humanlink_partner_commissions to authenticated;

drop policy if exists "Partners read own profile" on public.humanlink_partner_profiles;
create policy "Partners read own profile" on public.humanlink_partner_profiles
  for select to authenticated
  using (user_id = (select auth.uid()) or private.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "Partners read own referrals" on public.humanlink_partner_referrals;
create policy "Partners read own referrals" on public.humanlink_partner_referrals
  for select to authenticated
  using (partner_user_id = (select auth.uid()) or private.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "Partners read own commissions" on public.humanlink_partner_commissions;
create policy "Partners read own commissions" on public.humanlink_partner_commissions
  for select to authenticated
  using (partner_user_id = (select auth.uid()) or private.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "Partners read own payout requests" on public.humanlink_partner_payout_requests;
create policy "Partners read own payout requests" on public.humanlink_partner_payout_requests
  for select to authenticated
  using (partner_user_id = (select auth.uid()) or private.has_role((select auth.uid()), 'admin'::public.app_role));

create or replace function public.register_humanlink_partner(_application_note text default null)
returns setof public.humanlink_partner_profiles
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_user uuid := auth.uid();
  v_code text;
begin
  if v_user is null then raise exception 'Sign in required'; end if;
  select referral_code into v_code
    from public.humanlink_partner_profiles where user_id = v_user;
  if v_code is null then
    v_code := 'HL' || upper(substr(md5(random()::text || clock_timestamp()::text || v_user::text), 1, 10));
    insert into public.humanlink_partner_profiles(user_id, referral_code, application_note)
      values (v_user, v_code, left(nullif(trim(_application_note), ''), 500))
      on conflict (user_id) do nothing;
  end if;
  return query select * from public.humanlink_partner_profiles where user_id = v_user;
end;
$$;
revoke all on function public.register_humanlink_partner(text) from public, anon;
grant execute on function public.register_humanlink_partner(text) to authenticated;

create or replace function public.attribute_humanlink_referral(_referral_code text)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_user uuid := auth.uid();
  v_partner uuid;
begin
  if v_user is null then raise exception 'Sign in required'; end if;
  select p.user_id into v_partner
    from public.humanlink_partner_profiles p
    where p.referral_code = upper(trim(_referral_code))
      and p.status = 'active';
  if v_partner is null or v_partner = v_user then return false; end if;
  insert into public.humanlink_partner_referrals(partner_user_id, referred_user_id, referral_code)
    values (v_partner, v_user, upper(trim(_referral_code)))
    on conflict (referred_user_id) do nothing;
  return found;
end;
$$;
revoke all on function public.attribute_humanlink_referral(text) from public, anon;
grant execute on function public.attribute_humanlink_referral(text) to authenticated;

create or replace function private.capture_humanlink_referral_on_signup()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_code text := upper(trim(coalesce(new.raw_user_meta_data ->> 'humanlink_referral_code', '')));
  v_partner uuid;
begin
  if v_code = '' then return new; end if;
  select user_id into v_partner
    from public.humanlink_partner_profiles
    where referral_code = v_code and status = 'active';
  if v_partner is not null and v_partner <> new.id then
    insert into public.humanlink_partner_referrals(partner_user_id, referred_user_id, referral_code)
      values (v_partner, new.id, v_code)
      on conflict (referred_user_id) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function private.capture_humanlink_referral_on_signup() from public, anon, authenticated;
drop trigger if exists humanlink_capture_partner_referral_after_signup on auth.users;
create trigger humanlink_capture_partner_referral_after_signup
  after insert on auth.users
  for each row execute function private.capture_humanlink_referral_on_signup();

create or replace function private.create_humanlink_partner_commission()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_partner uuid;
  v_commission bigint;
begin
  if new.status is distinct from 'paid' or old.status = 'paid'
     or new.user_id is null or new.plan_id is null
     or new.amount is null or new.amount <= 0
     or new.plan_name not like 'HumanLink %' then
    return new;
  end if;

  select r.partner_user_id into v_partner
    from public.humanlink_partner_referrals r
    join public.humanlink_partner_profiles p on p.user_id = r.partner_user_id
    where r.referred_user_id = new.user_id and p.status = 'active';

  if v_partner is null then return new; end if;

  v_commission := floor(new.amount::numeric * 0.20)::bigint;
  if v_commission <= 0 then return new; end if;

  insert into public.humanlink_partner_commissions (
    partner_user_id, referred_user_id, payment_id, plan_name,
    gross_amount_paise, commission_rate, commission_amount_paise, available_at
  ) values (
    v_partner, new.user_id, new.id, new.plan_name,
    new.amount, 0.2000, v_commission, now() + interval '7 days'
  )
  on conflict (referred_user_id) do nothing;

  return new;
end;
$$;
revoke all on function private.create_humanlink_partner_commission() from public, anon, authenticated;
drop trigger if exists humanlink_create_partner_commission_after_payment on public.payments;
create trigger humanlink_create_partner_commission_after_payment
  after update of status on public.payments
  for each row execute function private.create_humanlink_partner_commission();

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
begin
  if v_user is null then raise exception 'Sign in required'; end if;
  if not exists (select 1 from public.humanlink_partner_profiles where user_id = v_user and status = 'active') then
    raise exception 'Active partner account required';
  end if;

  perform 1 from public.humanlink_partner_commissions
    where partner_user_id = v_user and status = 'approved' and available_at <= now()
    for update;
  select coalesce(sum(commission_amount_paise), 0)::bigint into v_amount
    from public.humanlink_partner_commissions
    where partner_user_id = v_user and status = 'approved' and available_at <= now();

  if v_amount < 50000 then raise exception 'Minimum payout request is ₹500'; end if;

  insert into public.humanlink_partner_payout_requests(partner_user_id, amount_paise, partner_note)
    values (v_user, v_amount, left(nullif(trim(_partner_note), ''), 500))
    returning id into v_request;

  update public.humanlink_partner_commissions
    set status = 'requested', payout_request_id = v_request
    where partner_user_id = v_user and status = 'approved' and available_at <= now();

  return query select v_request, v_amount;
end;
$$;
revoke all on function public.request_humanlink_partner_payout(text) from public, anon;
grant execute on function public.request_humanlink_partner_payout(text) to authenticated;

create or replace function public.admin_review_humanlink_partner(_partner_user_id uuid, _decision text, _admin_note text default null)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
begin
  if auth.uid() is null or not private.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Admin access required';
  end if;
  if _decision not in ('active','rejected','suspended') then raise exception 'Invalid partner decision'; end if;
  update public.humanlink_partner_profiles
    set status = _decision, reviewed_at = now(), reviewed_by = auth.uid(),
        application_note = case when _admin_note is null then application_note else left(_admin_note,500) end
    where user_id = _partner_user_id;
  return found;
end;
$$;
revoke all on function public.admin_review_humanlink_partner(uuid,text,text) from public, anon;
grant execute on function public.admin_review_humanlink_partner(uuid,text,text) to authenticated;

create or replace function public.admin_approve_humanlink_commission(_commission_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
begin
  if auth.uid() is null or not private.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Admin access required';
  end if;
  update public.humanlink_partner_commissions
    set status = 'approved'
    where id = _commission_id and status = 'pending' and available_at <= now();
  return found;
end;
$$;
revoke all on function public.admin_approve_humanlink_commission(uuid) from public, anon;
grant execute on function public.admin_approve_humanlink_commission(uuid) to authenticated;

create or replace function public.admin_review_humanlink_payout(_request_id uuid, _decision text, _payout_reference text default null, _admin_note text default null)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_status text;
begin
  if auth.uid() is null or not private.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Admin access required';
  end if;
  if _decision not in ('paid','rejected') then raise exception 'Invalid payout decision'; end if;
  if _decision = 'paid' and nullif(trim(_payout_reference), '') is null then
    raise exception 'Payout reference is required';
  end if;

  update public.humanlink_partner_payout_requests
    set status = _decision,
        payout_reference = case when _decision = 'paid' then left(_payout_reference, 160) else null end,
        admin_note = left(coalesce(_admin_note,''),500),
        reviewed_at = now(), reviewed_by = auth.uid(),
        paid_at = case when _decision = 'paid' then now() else null end
    where id = _request_id and status = 'requested'
    returning status into v_status;
  if not found then return false; end if;

  update public.humanlink_partner_commissions
    set status = case when _decision = 'paid' then 'paid' else 'approved' end,
        paid_at = case when _decision = 'paid' then now() else null end,
        payout_request_id = case when _decision = 'paid' then payout_request_id else null end
    where payout_request_id = _request_id and status = 'requested';
  return true;
end;
$$;
revoke all on function public.admin_review_humanlink_payout(uuid,text,text,text) from public, anon;
grant execute on function public.admin_review_humanlink_payout(uuid,text,text,text) to authenticated;
