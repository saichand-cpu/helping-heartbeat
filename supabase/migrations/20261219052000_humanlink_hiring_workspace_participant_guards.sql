-- Lock down participant-editable hiring records: candidates may decide only the
-- consent state; interview participants may change only interview status.
create or replace function private.guard_humanlink_resume_access_update()
returns trigger language plpgsql security invoker
set search_path = pg_catalog, public, private
as $$
begin
  if new.application_id is distinct from old.application_id
     or new.candidate_user_id is distinct from old.candidate_user_id
     or new.employer_user_id is distinct from old.employer_user_id
     or new.requested_at is distinct from old.requested_at then
    raise exception 'Resume request ownership cannot be changed';
  end if;
  if auth.uid() <> old.candidate_user_id then
    raise exception 'Only the candidate can change resume consent';
  end if;
  if new.status not in ('approved','declined','revoked') then
    raise exception 'Invalid resume consent decision';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_humanlink_resume_access_update() from public, anon, authenticated;
drop trigger if exists humanlink_guard_resume_access_update on public.humanlink_resume_access_requests;
create trigger humanlink_guard_resume_access_update before update on public.humanlink_resume_access_requests
for each row execute function private.guard_humanlink_resume_access_update();

create or replace function private.guard_humanlink_interview_update()
returns trigger language plpgsql security invoker
set search_path = pg_catalog, public, private
as $$
begin
  if new.application_id is distinct from old.application_id
     or new.candidate_user_id is distinct from old.candidate_user_id
     or new.employer_user_id is distinct from old.employer_user_id
     or new.scheduled_at is distinct from old.scheduled_at
     or new.duration_minutes is distinct from old.duration_minutes
     or new.mode is distinct from old.mode
     or new.meeting_link is distinct from old.meeting_link
     or new.location is distinct from old.location
     or new.notes is distinct from old.notes then
    raise exception 'Interview details cannot be reassigned';
  end if;
  if auth.uid() = old.candidate_user_id and new.status <> 'cancelled' then
    raise exception 'Candidates may only cancel an interview';
  end if;
  if auth.uid() <> old.candidate_user_id and auth.uid() <> old.employer_user_id then
    raise exception 'Only interview participants can update an interview';
  end if;
  if new.status not in ('scheduled','completed','cancelled') then
    raise exception 'Invalid interview status';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_humanlink_interview_update() from public, anon, authenticated;
drop trigger if exists humanlink_guard_interview_update on public.humanlink_interviews;
create trigger humanlink_guard_interview_update before update on public.humanlink_interviews
for each row execute function private.guard_humanlink_interview_update();
