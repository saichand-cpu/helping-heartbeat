create or replace function private.register_mobile_push_token(
  _token text, _platform text, _app_version text default null
)
returns boolean language plpgsql security definer
set search_path=pg_catalog,public,private,extensions
as $$
declare v_user uuid:=auth.uid();
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if _token is null or length(_token)<10 or length(_token)>4096 then raise exception 'Invalid push token'; end if;
  if _platform not in ('android','ios','web') then raise exception 'Unsupported platform'; end if;
  insert into public.mobile_push_tokens(user_id,token,platform,app_version,last_seen_at,updated_at)
  values (v_user,_token,_platform,nullif(left(coalesce(_app_version,''),40),''),now(),now())
  on conflict (token) do update set user_id=excluded.user_id,platform=excluded.platform,
    app_version=excluded.app_version,last_seen_at=now(),updated_at=now();
  return true;
end;
$$;
revoke all on function private.register_mobile_push_token(text,text,text) from public,anon,authenticated;
grant execute on function private.register_mobile_push_token(text,text,text) to authenticated;

create or replace function public.register_mobile_push_token(
  _token text, _platform text, _app_version text default null
)
returns boolean language sql security invoker
set search_path=pg_catalog,public,private
as $$ select private.register_mobile_push_token(_token,_platform,_app_version); $$;
revoke all on function public.register_mobile_push_token(text,text,text) from public,anon,authenticated;
grant execute on function public.register_mobile_push_token(text,text,text) to authenticated;
