-- HumanLink Jobs & Talent marketplace and recurring partner commissions.
-- Candidate discovery is opt-in; candidate contact details and resumes are not exposed in search.

insert into public.premium_plans (name, price_cents, currency, interval, features, is_active, sort_order, razorpay_plan_id)
select 'HumanLink Talent Search', 300000, 'INR', 'month',
       '["Search opt-in candidate profiles","Publish job openings","Review applications","HR and employer workspace"]'::jsonb,
       true, 12, null
where not exists (select 1 from public.premium_plans where name = 'HumanLink Talent Search');

update public.premium_plans
set price_cents = 300000, currency = 'INR', interval = 'month',
    features = '["Search opt-in candidate profiles","Publish job openings","Review applications","HR and employer workspace"]'::jsonb,
    is_active = true, razorpay_plan_id = null
where name = 'HumanLink Talent Search';

create table if not exists public.humanlink_candidate_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  headline text not null default '',
  profession text not null default '',
  experience_years numeric(4,1) not null default 0 check (experience_years between 0 and 60),
  education text not null default '',
  skills text[] not null default '{}',
  location text not null default '',
  employment_preference text not null default 'any' check (employment_preference in ('any','full_time','part_time','contract','internship','remote')),
  discoverable boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.humanlink_jobs (
  id uuid primary key default gen_random_uuid(),
  employer_user_id uuid not null references auth.users(id) on delete cascade,
  company_name text not null,
  title text not null,
  description text not null,
  location text not null default '',
  employment_type text not null default 'full_time' check (employment_type in ('full_time','part_time','contract','internship','remote')),
  salary_min integer,
  salary_max integer,
  skills text[] not null default '{}',
  status text not null default 'open' check (status in ('open','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (salary_min is null or salary_min >= 0),
  check (salary_max is null or salary_max >= 0),
  check (salary_min is null or salary_max is null or salary_max >= salary_min)
);

create table if not exists public.humanlink_job_applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.humanlink_jobs(id) on delete cascade,
  candidate_user_id uuid not null references auth.users(id) on delete cascade,
  cover_note text not null default '',
  status text not null default 'submitted' check (status in ('submitted','reviewing','shortlisted','rejected','hired','withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(job_id, candidate_user_id)
);

create index if not exists humanlink_candidate_discovery_idx
  on public.humanlink_candidate_profiles(discoverable, profession, location);
create index if not exists humanlink_jobs_open_idx
  on public.humanlink_jobs(status, created_at desc);
create index if not exists humanlink_jobs_employer_idx
  on public.humanlink_jobs(employer_user_id, created_at desc);
create index if not exists humanlink_job_applications_candidate_idx
  on public.humanlink_job_applications(candidate_user_id, created_at desc);
create index if not exists humanlink_job_applications_job_idx
  on public.humanlink_job_applications(job_id, status);

alter table public.humanlink_candidate_profiles enable row level security;
alter table public.humanlink_jobs enable row level security;
alter table public.humanlink_job_applications enable row level security;

revoke all on public.humanlink_candidate_profiles, public.humanlink_jobs, public.humanlink_job_applications from public, anon;
grant select, insert, update, delete on public.humanlink_candidate_profiles to authenticated;
grant select, insert, update, delete on public.humanlink_jobs to authenticated;
grant select, insert, update on public.humanlink_job_applications to authenticated;

drop policy if exists "Candidates manage own talent profile" on public.humanlink_candidate_profiles;
create policy "Candidates manage own talent profile" on public.humanlink_candidate_profiles
for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "Paid recruiters discover opted-in candidates" on public.humanlink_candidate_profiles;
create policy "Paid recruiters discover opted-in candidates" on public.humanlink_candidate_profiles
for select to authenticated
using (
  discoverable = true
  and exists (
    select 1 from public.subscriptions s
    where s.user_id = (select auth.uid())
      and s.tier = 'recruiter'
      and s.status = 'active'
      and s.expires_at > now()
  )
);

drop policy if exists "Authenticated users read open jobs" on public.humanlink_jobs;
create policy "Authenticated users read open jobs" on public.humanlink_jobs
for select to authenticated
using (status = 'open' or employer_user_id = (select auth.uid()));

drop policy if exists "Paid recruiters publish jobs" on public.humanlink_jobs;
create policy "Paid recruiters publish jobs" on public.humanlink_jobs
for insert to authenticated
with check (
  employer_user_id = (select auth.uid())
  and exists (
    select 1 from public.subscriptions s
    where s.user_id = (select auth.uid())
      and s.tier = 'recruiter'
      and s.status = 'active'
      and s.expires_at > now()
  )
);

drop policy if exists "Paid recruiters update own jobs" on public.humanlink_jobs;
create policy "Paid recruiters update own jobs" on public.humanlink_jobs
for update to authenticated
using (
  employer_user_id = (select auth.uid())
  and exists (
    select 1 from public.subscriptions s
    where s.user_id = (select auth.uid())
      and s.tier = 'recruiter'
      and s.status = 'active'
      and s.expires_at > now()
  )
)
with check (employer_user_id = (select auth.uid()));

drop policy if exists "Paid recruiters delete own jobs" on public.humanlink_jobs;
create policy "Paid recruiters delete own jobs" on public.humanlink_jobs
for delete to authenticated
using (
  employer_user_id = (select auth.uid())
  and exists (
    select 1 from public.subscriptions s
    where s.user_id = (select auth.uid())
      and s.tier = 'recruiter'
      and s.status = 'active'
      and s.expires_at > now()
  )
);

drop policy if exists "Candidates create own applications" on public.humanlink_job_applications;
create policy "Candidates create own applications" on public.humanlink_job_applications
for insert to authenticated
with check (
  candidate_user_id = (select auth.uid())
  and exists (select 1 from public.humanlink_jobs j where j.id = job_id and j.status = 'open')
);

drop policy if exists "Candidates and employers read applications" on public.humanlink_job_applications;
create policy "Candidates and employers read applications" on public.humanlink_job_applications
for select to authenticated
using (
  candidate_user_id = (select auth.uid())
  or exists (
    select 1 from public.humanlink_jobs j
    where j.id = job_id and j.employer_user_id = (select auth.uid())
      and exists (
        select 1 from public.subscriptions s
        where s.user_id = (select auth.uid())
          and s.tier = 'recruiter' and s.status = 'active' and s.expires_at > now()
      )
  )
);

drop policy if exists "Candidates withdraw own applications" on public.humanlink_job_applications;
create policy "Candidates withdraw own applications" on public.humanlink_job_applications
for update to authenticated
using (candidate_user_id = (select auth.uid()))
with check (candidate_user_id = (select auth.uid()) and status = 'withdrawn');

-- Keep the existing 20% first-payment commission and add 15% on every later
-- verified paid renewal. One commission row per actual payment, not per user.
alter table public.humanlink_partner_commissions
  drop constraint if exists humanlink_partner_commissions_referred_user_id_key;

create or replace function private.create_humanlink_partner_commission()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_partner uuid;
  v_commission bigint;
  v_rate numeric(5,4);
  v_prior_count integer;
begin
  if new.status is distinct from 'paid'
     or new.user_id is null or new.plan_id is null
     or new.amount is null or new.amount <= 0
     or new.plan_name not like 'HumanLink %' then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.status is not distinct from 'paid' then return new; end if;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));

  select r.partner_user_id into v_partner
  from public.humanlink_partner_referrals r
  join public.humanlink_partner_profiles p on p.user_id = r.partner_user_id
  where r.referred_user_id = new.user_id and p.status = 'active';

  if v_partner is null then return new; end if;

  select count(*)::integer into v_prior_count
  from public.humanlink_partner_commissions c
  where c.referred_user_id = new.user_id;

  v_rate := case when v_prior_count = 0 then 0.2000 else 0.1500 end;
  v_commission := floor(new.amount::numeric * v_rate)::bigint;
  if v_commission <= 0 then return new; end if;

  insert into public.humanlink_partner_commissions (
    partner_user_id, referred_user_id, payment_id, plan_name,
    gross_amount_paise, commission_rate, commission_amount_paise, available_at
  ) values (
    v_partner, new.user_id, new.id, new.plan_name,
    new.amount, v_rate, v_commission, now() + interval '7 days'
  )
  on conflict (payment_id) do nothing;

  return new;
end;
$$;

revoke all on function private.create_humanlink_partner_commission() from public, anon, authenticated;
drop trigger if exists humanlink_create_partner_commission_after_payment on public.payments;
create trigger humanlink_create_partner_commission_after_payment
after insert or update of status on public.payments
for each row execute function private.create_humanlink_partner_commission();

drop policy if exists "Paid employers manage application review status" on public.humanlink_job_applications;
create policy "Paid employers manage application review status" on public.humanlink_job_applications
for update to authenticated
using (
  exists (
    select 1 from public.humanlink_jobs j
    where j.id = job_id and j.employer_user_id = (select auth.uid())
      and exists (
        select 1 from public.subscriptions s
        where s.user_id = (select auth.uid())
          and s.tier = 'recruiter' and s.status = 'active' and s.expires_at > now()
      )
  )
)
with check (
  exists (
    select 1 from public.humanlink_jobs j
    where j.id = job_id and j.employer_user_id = (select auth.uid())
      and exists (
        select 1 from public.subscriptions s
        where s.user_id = (select auth.uid())
          and s.tier = 'recruiter' and s.status = 'active' and s.expires_at > now()
      )
  )
);
