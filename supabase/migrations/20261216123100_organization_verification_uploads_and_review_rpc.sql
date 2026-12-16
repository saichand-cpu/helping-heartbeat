-- Private storage for organization evidence and atomic reviewer decisions.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('verification-documents','verification-documents',false,8388608,
  array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=false, file_size_limit=8388608,
  allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "verification documents owner upload" on storage.objects;
create policy "verification documents owner upload"
on storage.objects for insert to authenticated
with check (bucket_id='verification-documents'
  and (storage.foldername(name))[1]=(select auth.uid())::text);

drop policy if exists "verification documents owner or admin read" on storage.objects;
create policy "verification documents owner or admin read"
on storage.objects for select to authenticated
using (bucket_id='verification-documents' and (
  (storage.foldername(name))[1]=(select auth.uid())::text
  or private.has_role((select auth.uid()), 'admin'::public.app_role)
));

drop policy if exists "verification requests owner insert" on public.verification_requests;
create policy "verification requests owner insert"
on public.verification_requests for insert to authenticated
with check (user_id=(select auth.uid()) and status='pending'
  and reviewed_by is null and reviewed_at is null and admin_notes is null);

create or replace function private.review_organization_verification(
  _request_id uuid, _decision text, _admin_notes text default null
)
returns public.verification_requests
language plpgsql security definer
set search_path=pg_catalog,public,private,extensions
as $$
declare v_request public.verification_requests;
begin
  if auth.uid() is null or not private.has_role(auth.uid(),'admin'::public.app_role) then
    raise exception 'Admin access required';
  end if;
  if _decision not in ('approved','rejected') then
    raise exception 'Decision must be approved or rejected';
  end if;
  update public.verification_requests
    set status=_decision, admin_notes=left(coalesce(_admin_notes,''),2000),
        reviewed_by=auth.uid(), reviewed_at=now(), updated_at=now()
    where id=_request_id and status='pending'
    returning * into v_request;
  if not found then raise exception 'Pending verification request not found'; end if;
  if _decision='approved' then
    update public.profiles set verified=true, updated_at=now() where id=v_request.user_id;
  end if;
  return v_request;
end;
$$;
revoke all on function private.review_organization_verification(uuid,text,text) from public,anon,authenticated;
grant execute on function private.review_organization_verification(uuid,text,text) to authenticated;

create or replace function public.review_organization_verification(
  _request_id uuid, _decision text, _admin_notes text default null
)
returns public.verification_requests
language sql security invoker
set search_path=pg_catalog,public,private
as $$ select private.review_organization_verification(_request_id,_decision,_admin_notes); $$;
revoke all on function public.review_organization_verification(uuid,text,text) from public,anon,authenticated;
grant execute on function public.review_organization_verification(uuid,text,text) to authenticated;
