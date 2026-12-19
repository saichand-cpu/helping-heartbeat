-- Applicants may share their professional profile with the employer for the
-- specific role they applied to; this does not grant resume access.
drop policy if exists "Hiring employers view applicant profiles" on public.humanlink_candidate_profiles;
create policy "Hiring employers view applicant profiles" on public.humanlink_candidate_profiles
for select to authenticated using (
  exists (
    select 1 from public.humanlink_job_applications a
    join public.humanlink_jobs j on j.id = a.job_id
    join public.subscriptions s on s.user_id = j.employer_user_id
    where a.candidate_user_id = humanlink_candidate_profiles.user_id
      and j.employer_user_id = (select auth.uid())
      and s.tier = 'recruiter' and s.status = 'active' and s.expires_at > now()
  )
);

drop policy if exists "Application participants read messages" on public.humanlink_application_messages;
create policy "Application participants read messages" on public.humanlink_application_messages
for select to authenticated using (
  (humanlink_application_messages.candidate_user_id = (select auth.uid())
   or humanlink_application_messages.employer_user_id = (select auth.uid()))
  and exists (select 1 from public.humanlink_job_applications a
    join public.humanlink_jobs j on j.id = a.job_id
    where a.id = humanlink_application_messages.application_id
      and a.candidate_user_id = humanlink_application_messages.candidate_user_id
      and j.employer_user_id = humanlink_application_messages.employer_user_id)
);

drop policy if exists "Application participants send messages" on public.humanlink_application_messages;
create policy "Application participants send messages" on public.humanlink_application_messages
for insert to authenticated with check (
  sender_user_id = (select auth.uid())
  and (humanlink_application_messages.candidate_user_id = (select auth.uid())
       or humanlink_application_messages.employer_user_id = (select auth.uid()))
  and exists (select 1 from public.humanlink_job_applications a
    join public.humanlink_jobs j on j.id = a.job_id
    where a.id = humanlink_application_messages.application_id
      and a.candidate_user_id = humanlink_application_messages.candidate_user_id
      and j.employer_user_id = humanlink_application_messages.employer_user_id)
  and (sender_user_id = humanlink_application_messages.candidate_user_id or exists (
    select 1 from public.subscriptions s where s.user_id = humanlink_application_messages.employer_user_id
      and s.tier = 'recruiter' and s.status = 'active' and s.expires_at > now()
  ))
);
