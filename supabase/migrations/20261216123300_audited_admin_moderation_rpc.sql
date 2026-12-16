create or replace function private.moderate_reported_user(
  _target_user_id uuid, _report_id uuid, _suspend boolean, _reason text default null
)
returns boolean language plpgsql security definer
set search_path=pg_catalog,public,private,extensions
as $$
declare v_admin uuid:=auth.uid(); v_report public.reports;
begin
  if v_admin is null or not private.has_role(v_admin,'admin'::public.app_role) then
    raise exception 'Admin access required';
  end if;
  select * into v_report from public.reports
    where id=_report_id and reported_user_id=_target_user_id for update;
  if not found then raise exception 'Report does not match the target user'; end if;
  update public.profiles set suspended=_suspend,
    suspended_at=case when _suspend then now() else null end,
    suspended_reason=case when _suspend then left(coalesce(_reason,v_report.reason),1000) else null end,
    updated_at=now() where id=_target_user_id;
  insert into public.moderation_actions(report_id,target_user_id,admin_id,action,reason)
    values (_report_id,_target_user_id,v_admin,
      case when _suspend then 'suspended' else 'unsuspended' end,
      left(coalesce(_reason,v_report.reason),1000));
  if _suspend then update public.reports set status='actioned',updated_at=now() where id=_report_id; end if;
  return true;
end;
$$;
revoke all on function private.moderate_reported_user(uuid,uuid,boolean,text) from public,anon,authenticated;
grant execute on function private.moderate_reported_user(uuid,uuid,boolean,text) to authenticated;

create or replace function public.moderate_reported_user(
  _target_user_id uuid,_report_id uuid,_suspend boolean,_reason text default null
)
returns boolean language sql security invoker
set search_path=pg_catalog,public,private
as $$ select private.moderate_reported_user(_target_user_id,_report_id,_suspend,_reason); $$;
revoke all on function public.moderate_reported_user(uuid,uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.moderate_reported_user(uuid,uuid,boolean,text) to authenticated;
