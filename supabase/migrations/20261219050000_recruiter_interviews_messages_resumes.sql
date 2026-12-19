-- Private resume storage, recruiter-candidate messaging and interview scheduling.
alter table public.humanlink_candidate_profiles add column if not exists resume_path text;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('humanlink-resumes','humanlink-resumes',false,10485760,
  array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set public=false,file_size_limit=10485760,
  allowed_mime_types=array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

create table if not exists public.humanlink_interviews (
 id uuid primary key default gen_random_uuid(),
 application_id uuid not null references public.humanlink_job_applications(id) on delete cascade,
 employer_user_id uuid not null references auth.users(id) on delete cascade,
 candidate_user_id uuid not null references auth.users(id) on delete cascade,
 scheduled_at timestamptz not null,
 duration_minutes integer not null default 30 check(duration_minutes between 15 and 240),
 meeting_url text not null default '',
 notes text not null default '',
 status text not null default 'proposed' check(status in ('proposed','confirmed','cancelled','completed')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists humanlink_interviews_candidate_idx on public.humanlink_interviews(candidate_user_id,scheduled_at);
create index if not exists humanlink_interviews_employer_idx on public.humanlink_interviews(employer_user_id,scheduled_at);
alter table public.humanlink_interviews enable row level security;
revoke all on public.humanlink_interviews from public,anon;
grant select,insert,update on public.humanlink_interviews to authenticated;

create table if not exists public.humanlink_messages (
 id uuid primary key default gen_random_uuid(),
 application_id uuid not null references public.humanlink_job_applications(id) on delete cascade,
 sender_user_id uuid not null references auth.users(id) on delete cascade,
 recipient_user_id uuid not null references auth.users(id) on delete cascade,
 body text not null check(char_length(body) between 1 and 5000),
 created_at timestamptz not null default now(),
 read_at timestamptz
);
create index if not exists humanlink_messages_application_idx on public.humanlink_messages(application_id,created_at);
alter table public.humanlink_messages enable row level security;
revoke all on public.humanlink_messages from public,anon;
grant select,insert,update on public.humanlink_messages to authenticated;

drop policy if exists "Interview participants read" on public.humanlink_interviews;
create policy "Interview participants read" on public.humanlink_interviews for select to authenticated
using (employer_user_id=auth.uid() or candidate_user_id=auth.uid());
drop policy if exists "Subscribed employer schedules interviews" on public.humanlink_interviews;
create policy "Subscribed employer schedules interviews" on public.humanlink_interviews for insert to authenticated
with check (employer_user_id=auth.uid() and exists (
 select 1 from public.humanlink_job_applications a join public.humanlink_jobs j on j.id=a.job_id
 where a.id=application_id and a.candidate_user_id=candidate_user_id and j.employer_user_id=auth.uid()
) and exists(select 1 from public.subscriptions s where s.user_id=auth.uid()
 and s.tier='recruiter' and s.status='active' and s.expires_at>now()));
drop policy if exists "Interview participants update" on public.humanlink_interviews;
create policy "Interview participants update" on public.humanlink_interviews for update to authenticated
using (employer_user_id=auth.uid() or candidate_user_id=auth.uid())
with check (employer_user_id=auth.uid() or candidate_user_id=auth.uid());

drop policy if exists "Application participants read messages" on public.humanlink_messages;
create policy "Application participants read messages" on public.humanlink_messages for select to authenticated
using (sender_user_id=auth.uid() or recipient_user_id=auth.uid());
drop policy if exists "Application participants send messages" on public.humanlink_messages;
create policy "Application participants send messages" on public.humanlink_messages for insert to authenticated
with check (sender_user_id=auth.uid() and exists (
 select 1 from public.humanlink_job_applications a join public.humanlink_jobs j on j.id=a.job_id
 where a.id=application_id and (
  (a.candidate_user_id=auth.uid() and recipient_user_id=j.employer_user_id)
  or (j.employer_user_id=auth.uid() and recipient_user_id=a.candidate_user_id
   and exists(select 1 from public.subscriptions s where s.user_id=auth.uid()
    and s.tier='recruiter' and s.status='active' and s.expires_at>now()))
 )
));
drop policy if exists "Recipients mark messages read" on public.humanlink_messages;
create policy "Recipients mark messages read" on public.humanlink_messages for update to authenticated
using (recipient_user_id=auth.uid()) with check (recipient_user_id=auth.uid());

drop policy if exists "Candidate uploads own resume" on storage.objects;
create policy "Candidate uploads own resume" on storage.objects for insert to authenticated
with check (bucket_id='humanlink-resumes' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "Candidate reads own resume or subscribed employer reads applicant resume" on storage.objects;
create policy "Candidate reads own resume or subscribed employer reads applicant resume" on storage.objects for select to authenticated
using (bucket_id='humanlink-resumes' and (
 (storage.foldername(name))[1]=auth.uid()::text
 or exists (
  select 1 from public.humanlink_candidate_profiles cp
  join public.humanlink_job_applications a on a.candidate_user_id=cp.user_id
  join public.humanlink_jobs j on j.id=a.job_id
  join public.subscriptions s on s.user_id=j.employer_user_id
  where cp.user_id::text=(storage.foldername(name))[1]
   and cp.resume_path=name and j.employer_user_id=auth.uid()
   and s.tier='recruiter' and s.status='active' and s.expires_at>now()
 )
));
drop policy if exists "Candidate updates own resume" on storage.objects;
create policy "Candidate updates own resume" on storage.objects for update to authenticated
using (bucket_id='humanlink-resumes' and (storage.foldername(name))[1]=auth.uid()::text)
with check (bucket_id='humanlink-resumes' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "Candidate deletes own resume" on storage.objects;
create policy "Candidate deletes own resume" on storage.objects for delete to authenticated
using (bucket_id='humanlink-resumes' and (storage.foldername(name))[1]=auth.uid()::text);
