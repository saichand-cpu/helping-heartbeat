-- Recruiter workspace: employer-scoped application review.
create or replace function public.humanlink_review_application(p_application_id uuid, p_status text)
returns void language plpgsql security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null or p_status not in ('reviewing','shortlisted','rejected','hired') then
    raise exception 'Invalid review request';
  end if;
  if not exists (select 1 from public.subscriptions s where s.user_id=auth.uid()
    and s.tier='recruiter' and s.status='active' and s.expires_at>now()) then
    raise exception 'Active recruiter subscription required';
  end if;
  update public.humanlink_job_applications a set status=p_status, updated_at=now()
  from public.humanlink_jobs j where a.id=p_application_id and a.job_id=j.id
    and j.employer_user_id=auth.uid() and a.status <> 'withdrawn';
  if not found then raise exception 'Application not found or unavailable'; end if;
end;
$$;
revoke all on function public.humanlink_review_application(uuid,text) from public, anon;
grant execute on function public.humanlink_review_application(uuid,text) to authenticated;
-- Prevent applicants from changing application ownership or review status on insert.
create or replace function private.guard_humanlink_application()
returns trigger language plpgsql set search_path=pg_catalog,public as $$
begin
  if tg_op='INSERT' then
    if new.status <> 'submitted' then raise exception 'Invalid initial status'; end if;
  elsif auth.uid()=old.candidate_user_id and
    (new.job_id is distinct from old.job_id or new.candidate_user_id is distinct from old.candidate_user_id
      or new.id is distinct from old.id or new.status <> 'withdrawn') then
    raise exception 'Invalid application change';
  end if;
  return new;
end;
$$;
drop trigger if exists guard_humanlink_application on public.humanlink_job_applications;
create trigger guard_humanlink_application before insert or update on public.humanlink_job_applications
for each row execute function private.guard_humanlink_application();
