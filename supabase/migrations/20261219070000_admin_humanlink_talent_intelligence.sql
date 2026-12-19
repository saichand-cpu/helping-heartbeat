create table if not exists public.humanlink_recruiter_search_events (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null references auth.users(id) on delete cascade,
  search_type text not null check (search_type in ('candidate_search','job_search')),
  query_text text,
  location_filter text,
  filters jsonb not null default '{}'::jsonb,
  result_count integer not null default 0 check (result_count >= 0),
  created_at timestamptz not null default now()
);

create index if not exists recruiter_search_events_created_idx
  on public.humanlink_recruiter_search_events (created_at desc);
create index if not exists recruiter_search_events_actor_created_idx
  on public.humanlink_recruiter_search_events (actor_user_id, created_at desc);
create index if not exists recruiter_search_events_type_created_idx
  on public.humanlink_recruiter_search_events (search_type, created_at desc);

alter table public.humanlink_recruiter_search_events enable row level security;
drop policy if exists "Recruiters log their own searches" on public.humanlink_recruiter_search_events;
create policy "Recruiters log their own searches"
  on public.humanlink_recruiter_search_events for insert to authenticated
  with check (actor_user_id = (select auth.uid()));
drop policy if exists "Users read their own recruiter searches" on public.humanlink_recruiter_search_events;
create policy "Users read their own recruiter searches"
  on public.humanlink_recruiter_search_events for select to authenticated
  using (actor_user_id = (select auth.uid()));

revoke all on public.humanlink_recruiter_search_events from anon;
grant select, insert on public.humanlink_recruiter_search_events to authenticated;

create or replace function public.admin_humanlink_talent_overview()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, private
as $$
declare
  result jsonb;
begin
  if auth.uid() is null or not private.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'generated_at', now(),
    'stats', jsonb_build_object(
      'candidate_profiles', (select count(*) from public.humanlink_candidate_profiles),
      'discoverable_candidates', (select count(*) from public.humanlink_candidate_profiles where discoverable),
      'employer_accounts', (select count(distinct employer_user_id) from public.humanlink_jobs),
      'recruiter_subscriptions_active', (select count(*) from public.subscriptions where tier='recruiter' and status='active' and coalesce(expires_at,current_period_end) > now()),
      'jobs_total', (select count(*) from public.humanlink_jobs),
      'jobs_open', (select count(*) from public.humanlink_jobs where status='open'),
      'applications_total', (select count(*) from public.humanlink_job_applications),
      'interviews_total', (select count(*) from public.humanlink_interviews),
      'messages_total', (select count(*) from public.humanlink_messages),
      'searches_total', (select count(*) from public.humanlink_recruiter_search_events),
      'searches_7d', (select count(*) from public.humanlink_recruiter_search_events where created_at >= now()-interval '7 days'),
      'active_searching_accounts_7d', (select count(distinct actor_user_id) from public.humanlink_recruiter_search_events where created_at >= now()-interval '7 days'),
      'recruiter_payments_count', (select count(*) from public.payments where status in ('captured','paid','success') and (plan_name ilike '%recruit%' or plan_name ilike '%talent%')),
      'recruiter_revenue_minor', (select coalesce(sum(amount),0) from public.payments where status in ('captured','paid','success') and (plan_name ilike '%recruit%' or plan_name ilike '%talent%'))
    ),
    'searches_by_type', coalesce((
      select jsonb_agg(jsonb_build_object('search_type',x.search_type,'searches',x.searches,'accounts',x.accounts,'avg_results',x.avg_results))
      from (select search_type,count(*) searches,count(distinct actor_user_id) accounts,round(avg(result_count),1) avg_results
            from public.humanlink_recruiter_search_events group by search_type) x
    ),'[]'::jsonb),
    'top_searches', coalesce((
      select jsonb_agg(to_jsonb(x)) from (
        select search_type, coalesce(nullif(query_text,''),'(no keyword)') query_text,
               coalesce(nullif(location_filter,''),'(any location)') location_filter,
               count(*) searches, round(avg(result_count),1) avg_results,
               max(created_at) last_searched_at
        from public.humanlink_recruiter_search_events
        group by search_type,query_text,location_filter
        order by count(*) desc, max(created_at) desc limit 30
      ) x
    ),'[]'::jsonb),
    'recent_searches', coalesce((
      select jsonb_agg(to_jsonb(x)) from (
        select e.id,e.search_type,e.query_text,e.location_filter,e.filters,e.result_count,e.created_at,
               p.full_name as actor_name,u.email as actor_email
        from public.humanlink_recruiter_search_events e
        left join public.profiles p on p.id=e.actor_user_id
        left join auth.users u on u.id=e.actor_user_id
        order by e.created_at desc limit 100
      ) x
    ),'[]'::jsonb),
    'recruiters', coalesce((
      select jsonb_agg(to_jsonb(x)) from (
        select s.user_id,p.full_name,u.email,s.plan_name,s.status,s.started_at,s.expires_at,
          (select count(*) from public.humanlink_jobs j where j.employer_user_id=s.user_id) jobs_posted,
          (select count(*) from public.humanlink_recruiter_search_events e where e.actor_user_id=s.user_id) searches_made,
          (select count(*) from public.humanlink_recruiter_search_events e where e.actor_user_id=s.user_id and e.created_at >= now()-interval '7 days') searches_last_7d,
          (select max(e.created_at) from public.humanlink_recruiter_search_events e where e.actor_user_id=s.user_id) last_search_at
        from public.subscriptions s
        left join public.profiles p on p.id=s.user_id
        left join auth.users u on u.id=s.user_id
        where s.tier='recruiter'
        order by s.created_at desc limit 200
      ) x
    ),'[]'::jsonb),
    'jobs', coalesce((
      select jsonb_agg(to_jsonb(x)) from (
        select j.id,j.company_name,j.title,j.location,j.employment_type,j.status,j.created_at,
          p.full_name employer_name,u.email employer_email,
          (select count(*) from public.humanlink_job_applications a where a.job_id=j.id) application_count
        from public.humanlink_jobs j
        left join public.profiles p on p.id=j.employer_user_id
        left join auth.users u on u.id=j.employer_user_id
        order by j.created_at desc limit 100
      ) x
    ),'[]'::jsonb),
    'applications', coalesce((
      select jsonb_agg(to_jsonb(x)) from (
        select a.id,a.status,a.created_at,j.title job_title,j.company_name,
          cp.headline candidate_headline,cp.profession candidate_profession,
          cp.experience_years,candidate.full_name candidate_name,cu.email candidate_email,
          employer.full_name employer_name,eu.email employer_email
        from public.humanlink_job_applications a
        join public.humanlink_jobs j on j.id=a.job_id
        left join public.humanlink_candidate_profiles cp on cp.user_id=a.candidate_user_id
        left join public.profiles candidate on candidate.id=a.candidate_user_id
        left join auth.users cu on cu.id=a.candidate_user_id
        left join public.profiles employer on employer.id=j.employer_user_id
        left join auth.users eu on eu.id=j.employer_user_id
        order by a.created_at desc limit 150
      ) x
    ),'[]'::jsonb),
    'pipeline', coalesce((
      select jsonb_agg(jsonb_build_object('status',x.status,'total',x.total))
      from (select status,count(*) total from public.humanlink_job_applications group by status order by count(*) desc) x
    ),'[]'::jsonb),
    'candidates', coalesce((
      select jsonb_agg(to_jsonb(x)) from (
        select cp.user_id,p.full_name,u.email,cp.headline,cp.profession,cp.experience_years,
          cp.education,cp.skills,cp.location,cp.employment_preference,cp.discoverable,cp.updated_at,
          exists(select 1 from public.humanlink_candidate_resumes r where r.candidate_user_id=cp.user_id) has_resume,
          (select count(*) from public.humanlink_job_applications a where a.candidate_user_id=cp.user_id) applications_count
        from public.humanlink_candidate_profiles cp
        left join public.profiles p on p.id=cp.user_id
        left join auth.users u on u.id=cp.user_id
        order by cp.updated_at desc nulls last limit 150
      ) x
    ),'[]'::jsonb)
  ) into result;

  return result;
end;
$$;

revoke all on function public.admin_humanlink_talent_overview() from public, anon;
grant execute on function public.admin_humanlink_talent_overview() to authenticated;
