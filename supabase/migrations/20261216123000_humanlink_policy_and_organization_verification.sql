revoke execute on function private.can_view_follow_list(uuid,uuid,text) from anon;
revoke execute on function private.can_view_post(uuid,uuid) from anon;
revoke execute on function private.can_view_profile(uuid,uuid) from anon;
revoke execute on function private.is_group_admin(uuid,uuid) from anon;
revoke execute on function private.is_group_member(uuid,uuid) from anon;
drop policy if exists "Public can view active advertisements" on public.advertisements;
alter policy "Active ads viewable by everyone" on public.advertisements
  using ((active = true and (ends_at is null or ends_at > now()))
    or private.has_role((select auth.uid()), 'admin'::public.app_role));
alter policy "Anyone reads active plans" on public.premium_plans
  using (is_active or private.has_role((select auth.uid()), 'admin'::public.app_role));
drop policy if exists "payment_settings_deny_non_admin" on public.payment_settings;
alter table public.verification_requests
  add column if not exists organization_name text,
  add column if not exists registration_number text,
  add column if not exists website_url text,
  add column if not exists contact_name text,
  add column if not exists contact_phone text,
  add column if not exists country text default 'India';
create index if not exists verification_requests_status_created_idx
  on public.verification_requests (status, created_at desc);
create unique index if not exists verification_requests_one_pending_kind_idx
  on public.verification_requests (user_id, kind) where status = 'pending';
