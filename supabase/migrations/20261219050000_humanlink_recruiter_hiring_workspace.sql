-- Full recruiter hiring workspace: hiring pipeline, consent-based resumes,
-- application conversations, interviews and status audit.
create table if not exists public.humanlink_candidate_resumes (
  id uuid primary key default gen_random_uuid(),
  candidate_user_id uuid not null unique references auth.users(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null,
  file_size_bytes bigint not null check (file_size_bytes > 0 and file_size_bytes <= 10485760),
  updated_at timestamptz not null default now()
);

create table if not exists public.humanlink_resume_access_requests (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.humanlink_job_applications(id) on delete cascade,
  candidate_user_id uuid not null references auth.users(id) on delete cascade,
  employer_user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'requested' check (status in ('requested','approved','declined','revoked')),
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  unique(application_id)
);

create table if not exists public.humanlink_application_messages (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.humanlink_job_applications(id) on delete cascade,
  sender_user_id uuid not null references auth.users(id) on delete cascade,
  candidate_user_id uuid not null references auth.users(id) on delete cascade,
  employer_user_id uuid not null references auth.users(id) on delete cascade,
  message text not null check (char_length(trim(message)) between 1 and 4000),
  created_at timestamptz not null default now()
);

create table if not exists public.humanlink_interviews (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.humanlink_job_applications(id) on delete cascade,
  candidate_user_id uuid not null references auth.users(id) on delete cascade,
  employer_user_id uuid not null references auth.users(id) on delete cascade,
  scheduled_at timestamptz not null,
  duration_minutes integer not null default 30 check (duration_minutes between 15 and 240),
  mode text not null default 'online' check (mode in ('online','phone','in_person')),
  meeting_link text,
  location text,
  notes text not null default '',
  status text not null default 'scheduled' check (status in ('scheduled','completed','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.humanlink_application_status_history (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.humanlink_job_applications(id) on delete cascade,
  changed_by uuid not null references auth.users(id) on delete cascade,
  old_status text,
  new_status text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists hl_messages_application_created_idx
  on public.humanlink_application_messages(application_id, created_at);
create index if not exists hl_interviews_employer_date_idx
  on public.humanlink_interviews(employer_user_id, scheduled_at);
create index if not exists hl_interviews_candidate_date_idx
  on public.humanlink_interviews(candidate_user_id, scheduled_at);
create index if not exists hl_status_history_application_idx
  on public.humanlink_application_status_history(application_id, created_at desc);

-- Expand the hiring pipeline while retaining existing application data.
alter table public.humanlink_job_applications
  drop constraint if exists humanlink_job_applications_status_check;
alter table public.humanlink_job_applications
  add constraint humanlink_job_applications_status_check
  check (status in ('submitted','screening','reviewing','shortlisted','interview','offer','hired','rejected','withdrawn'));

alter table public.humanlink_candidate_resumes enable row level security;
alter table public.humanlink_resume_access_requests enable row level security;
alter table public.humanlink_application_messages enable row level security;
alter table public.humanlink_interviews enable row level security;
alter table public.humanlink_application_status_history enable row level security;

revoke all on public.humanlink_candidate_resumes, public.humanlink_resume_access_requests,
  public.humanlink_application_messages, public.humanlink_interviews,
  public.humanlink_application_status_history from public, anon;
grant select, insert, update, delete on public.humanlink_candidate_resumes to authenticated;
grant select, insert, update on public.humanlink_resume_access_requests to authenticated;
grant select, insert on public.humanlink_application_messages to authenticated;
grant select, insert, update on public.humanlink_interviews to authenticated;
grant select on public.humanlink_application_status_history to authenticated;

drop policy if exists "Candidates manage own resume metadata" on public.humanlink_candidate_resumes;
create policy "Candidates manage own resume metadata" on public.humanlink_candidate_resumes
for all to authenticated using (candidate_user_id = (select auth.uid()))
with check (candidate_user_id = (select auth.uid()));

drop policy if exists "Recruiters view resume metadata after consent" on public.humanlink_candidate_resumes;
create policy "Recruiters view resume metadata after consent" on public.humanlink_candidate_resumes
for select to authenticated using (
  exists (
    select 1 from public.humanlink_resume_access_requests r
    join public.subscriptions s on s.user_id = r.employer_user_id
    where r.candidate_user_id = humanlink_candidate_resumes.candidate_user_id
      and r.employer_user_id = (select auth.uid())
      and r.status = 'approved'
      and s.tier = 'recruiter' and s.status = 'active' and s.expires_at > now()
  )
);

drop policy if exists "Candidates and hiring employers read resume requests" on public.humanlink_resume_access_requests;
create policy "Candidates and hiring employers read resume requests" on public.humanlink_resume_access_requests
for select to authenticated using (
  candidate_user_id = (select auth.uid()) or
  (employer_user_id = (select auth.uid()) and exists (
    select 1 from public.subscriptions s where s.user_id = (select auth.uid())
      and s.tier = 'recruiter' and s.status = 'active' and s.expires_at > now()
  ))
);

drop policy if exists "Subscribed employers request resume access" on public.humanlink_resume_access_requests;
create policy "Subscribed employers request resume access" on public.humanlink_resume_access_requests
for insert to authenticated with check (
  employer_user_id = (select auth.uid()) and status = 'requested'
  and exists (
    select 1 from public.humanlink_job_applications a
    join public.humanlink_jobs j on j.id = a.job_id
    where a.id = application_id and a.candidate_user_id = humanlink_resume_access_requests.candidate_user_id
      and j.employer_user_id = (select auth.uid())
  )
  and exists (select 1 from public.subscriptions s where s.user_id = (select auth.uid())
    and s.tier = 'recruiter' and s.status = 'active' and s.expires_at > now())
);

drop policy if exists "Candidates decide resume access" on public.humanlink_resume_access_requests;
create policy "Candidates decide resume access" on public.humanlink_resume_access_requests
for update to authenticated using (candidate_user_id = (select auth.uid()))
with check (candidate_user_id = (select auth.uid()) and status in ('approved','declined','revoked'));

drop policy if exists "Application participants read messages" on public.humanlink_application_messages;
create policy "Application participants read messages" on public.humanlink_application_messages
for select to authenticated using (
  (candidate_user_id = (select auth.uid()) or employer_user_id = (select auth.uid()))
  and exists (select 1 from public.humanlink_job_applications a
    join public.humanlink_jobs j on j.id = a.job_id
    where a.id = application_id and a.candidate_user_id = candidate_user_id
      and j.employer_user_id = employer_user_id)
);

drop policy if exists "Application participants send messages" on public.humanlink_application_messages;
create policy "Application participants send messages" on public.humanlink_application_messages
for insert to authenticated with check (
  sender_user_id = (select auth.uid())
  and (candidate_user_id = (select auth.uid()) or employer_user_id = (select auth.uid()))
  and exists (select 1 from public.humanlink_job_applications a
    join public.humanlink_jobs j on j.id = a.job_id
    where a.id = application_id and a.candidate_user_id = candidate_user_id
      and j.employer_user_id = employer_user_id)
  and (sender_user_id = candidate_user_id or exists (
    select 1 from public.subscriptions s where s.user_id = employer_user_id
      and s.tier = 'recruiter' and s.status = 'active' and s.expires_at > now()
  ))
);

drop policy if exists "Interview participants read interviews" on public.humanlink_interviews;
create policy "Interview participants read interviews" on public.humanlink_interviews
for select to authenticated using (
  candidate_user_id = (select auth.uid()) or
  (employer_user_id = (select auth.uid()) and exists (
    select 1 from public.subscriptions s where s.user_id = (select auth.uid())
      and s.tier = 'recruiter' and s.status = 'active' and s.expires_at > now()
  ))
);

drop policy if exists "Subscribed employers schedule interviews" on public.humanlink_interviews;
create policy "Subscribed employers schedule interviews" on public.humanlink_interviews
for insert to authenticated with check (
  employer_user_id = (select auth.uid())
  and exists (select 1 from public.humanlink_job_applications a
    join public.humanlink_jobs j on j.id = a.job_id
    where a.id = application_id and a.candidate_user_id = candidate_user_id
      and j.employer_user_id = (select auth.uid()))
  and exists (select 1 from public.subscriptions s where s.user_id = (select auth.uid())
    and s.tier = 'recruiter' and s.status = 'active' and s.expires_at > now())
);

drop policy if exists "Hiring participants update interview" on public.humanlink_interviews;
create policy "Hiring participants update interview" on public.humanlink_interviews
for update to authenticated using (
  candidate_user_id = (select auth.uid()) or employer_user_id = (select auth.uid())
) with check (
  candidate_user_id = (select auth.uid()) or employer_user_id = (select auth.uid())
);

drop policy if exists "Application participants read status history" on public.humanlink_application_status_history;
create policy "Application participants read status history" on public.humanlink_application_status_history
for select to authenticated using (
  exists (select 1 from public.humanlink_job_applications a
    join public.humanlink_jobs j on j.id = a.job_id
    where a.id = application_id and
      (a.candidate_user_id = (select auth.uid()) or j.employer_user_id = (select auth.uid())))
);

-- Prevent either party from changing application ownership or job association.
create or replace function private.guard_humanlink_application_update()
returns trigger language plpgsql security invoker
set search_path = pg_catalog, public, private
as $$
begin
  if new.job_id is distinct from old.job_id
     or new.candidate_user_id is distinct from old.candidate_user_id then
    raise exception 'Application ownership cannot be changed';
  end if;
  if auth.uid() = old.candidate_user_id then
    if new.status <> 'withdrawn' or old.status = 'hired' then
      raise exception 'Candidates may only withdraw an application';
    end if;
  elsif not exists (
    select 1 from public.humanlink_jobs j
    where j.id = old.job_id and j.employer_user_id = auth.uid()
  ) then
    raise exception 'Only the hiring employer can update this application';
  end if;
  return new;
end;
$$;

drop trigger if exists humanlink_guard_application_update on public.humanlink_job_applications;
create trigger humanlink_guard_application_update before update on public.humanlink_job_applications
for each row execute function private.guard_humanlink_application_update();

drop policy if exists "Subscribed employers update application pipeline" on public.humanlink_job_applications;
create policy "Subscribed employers update application pipeline" on public.humanlink_job_applications
for update to authenticated using (
  exists (select 1 from public.humanlink_jobs j
    join public.subscriptions s on s.user_id = j.employer_user_id
    where j.id = humanlink_job_applications.job_id and j.employer_user_id = (select auth.uid())
      and s.tier = 'recruiter' and s.status = 'active' and s.expires_at > now())
) with check (
  exists (select 1 from public.humanlink_jobs j
    where j.id = humanlink_job_applications.job_id and j.employer_user_id = (select auth.uid()))
);

create or replace function private.log_humanlink_application_status()
returns trigger language plpgsql security definer
set search_path = pg_catalog, public, private
as $$
begin
  if new.status is distinct from old.status then
    insert into public.humanlink_application_status_history(application_id, changed_by, old_status, new_status)
    values (new.id, auth.uid(), old.status, new.status);
  end if;
  return new;
end;
$$;
revoke all on function private.log_humanlink_application_status() from public, anon, authenticated;
drop trigger if exists humanlink_log_application_status on public.humanlink_job_applications;
create trigger humanlink_log_application_status after update of status on public.humanlink_job_applications
for each row execute function private.log_humanlink_application_status();

-- Private resume bucket. Object key starts with candidate UUID.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('humanlink-resumes','humanlink-resumes',false,10485760,
  array['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set public=false, file_size_limit=10485760,
  allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Candidates upload own resume" on storage.objects;
create policy "Candidates upload own resume" on storage.objects
for insert to authenticated with check (
  bucket_id = 'humanlink-resumes' and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "Candidates manage own resume objects" on storage.objects;
create policy "Candidates manage own resume objects" on storage.objects
for all to authenticated using (
  bucket_id = 'humanlink-resumes' and (storage.foldername(name))[1] = (select auth.uid())::text
) with check (
  bucket_id = 'humanlink-resumes' and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "Approved recruiters read candidate resumes" on storage.objects;
create policy "Approved recruiters read candidate resumes" on storage.objects
for select to authenticated using (
  bucket_id = 'humanlink-resumes'
  and exists (
    select 1 from public.humanlink_candidate_resumes cr
    join public.humanlink_resume_access_requests rr on rr.candidate_user_id = cr.candidate_user_id
    join public.subscriptions s on s.user_id = rr.employer_user_id
    where cr.storage_path = storage.objects.name
      and rr.employer_user_id = (select auth.uid()) and rr.status = 'approved'
      and s.tier = 'recruiter' and s.status = 'active' and s.expires_at > now()
  )
);
