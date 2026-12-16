-- Consolidate permissive RLS policies without changing the allowed principals.
alter policy "Users can delete their own advertisements" on public.advertisements
  using ((select auth.uid()) = user_id or private.has_role((select auth.uid()), 'admin'::public.app_role));
drop policy if exists "Admins manage ads delete" on public.advertisements;
alter policy "Users can create their own advertisements" on public.advertisements
  with check ((select auth.uid()) = user_id or private.has_role((select auth.uid()), 'admin'::public.app_role));
drop policy if exists "Admins manage ads insert" on public.advertisements;
alter policy "Users can update their own advertisements" on public.advertisements
  using ((select auth.uid()) = user_id or private.has_role((select auth.uid()), 'admin'::public.app_role))
  with check ((select auth.uid()) = user_id or private.has_role((select auth.uid()), 'admin'::public.app_role));
drop policy if exists "Admins manage ads update" on public.advertisements;

drop policy if exists "Users manage own blocks" on public.blocked_users;
create policy "Users create own blocks" on public.blocked_users for insert to authenticated
  with check ((select auth.uid()) = blocker_id);
create policy "Users update own blocks" on public.blocked_users for update to authenticated
  using ((select auth.uid()) = blocker_id) with check ((select auth.uid()) = blocker_id);
create policy "Users delete own blocks" on public.blocked_users for delete to authenticated
  using ((select auth.uid()) = blocker_id);
alter policy "Users can see if blocked by them" on public.blocked_users
  using ((select auth.uid()) = blocker_id or (select auth.uid()) = blocked_user_id);

alter policy "Requester can delete" on public.help_requests
  using ((select auth.uid()) = requester_id or private.has_role((select auth.uid()), 'admin'::public.app_role));
drop policy if exists "Admins can delete any request" on public.help_requests;

drop policy if exists "admins manage policy versions" on public.policy_versions;
create policy "admins insert policy versions" on public.policy_versions for insert to authenticated
  with check (private.has_role((select auth.uid()), 'admin'::public.app_role));
create policy "admins update policy versions" on public.policy_versions for update to authenticated
  using (private.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (private.has_role((select auth.uid()), 'admin'::public.app_role));
create policy "admins delete policy versions" on public.policy_versions for delete to authenticated
  using (private.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "Admins manage plans" on public.premium_plans;
create policy "Admins insert plans" on public.premium_plans for insert to authenticated
  with check (private.has_role((select auth.uid()), 'admin'::public.app_role));
create policy "Admins update plans" on public.premium_plans for update to authenticated
  using (private.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (private.has_role((select auth.uid()), 'admin'::public.app_role));
create policy "Admins delete plans" on public.premium_plans for delete to authenticated
  using (private.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "Owner can manage own contact" on public.profile_contacts;
create policy "Owner can insert own contact" on public.profile_contacts for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Owner can update own contact" on public.profile_contacts for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Owner can delete own contact" on public.profile_contacts for delete to authenticated
  using ((select auth.uid()) = user_id);
alter policy "Accepted offer counterparty can read contact" on public.profile_contacts
  using (
    (select auth.uid()) = user_id
    or exists (
      select 1 from public.request_offers ro
      join public.help_requests hr on hr.id = ro.request_id
      where ro.status = 'accepted'::public.offer_status
        and ((ro.helper_id = public.profile_contacts.user_id and hr.requester_id = (select auth.uid()))
          or (hr.requester_id = public.profile_contacts.user_id and ro.helper_id = (select auth.uid())))
    )
  );

alter policy "Helpers can withdraw their pending offers" on public.request_offers
  using (
    (helper_id = (select auth.uid()) and status = 'pending'::public.offer_status)
    or exists (select 1 from public.help_requests hr
      where hr.id = request_offers.request_id and hr.requester_id = (select auth.uid()))
  )
  with check (
    (helper_id = (select auth.uid()) and status = 'withdrawn'::public.offer_status)
    or exists (select 1 from public.help_requests hr
      where hr.id = request_offers.request_id and hr.requester_id = (select auth.uid()))
  );
drop policy if exists "Request owners manage offers" on public.request_offers;

drop policy if exists "admins manage support config" on public.support_config;
create policy "admins insert support config" on public.support_config for insert to authenticated
  with check (private.has_role((select auth.uid()), 'admin'::public.app_role));
create policy "admins update support config" on public.support_config for update to authenticated
  using (private.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (private.has_role((select auth.uid()), 'admin'::public.app_role));
create policy "admins delete support config" on public.support_config for delete to authenticated
  using (private.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "Admins manage team members" on public.team_members;
create policy "Admins insert team members" on public.team_members for insert to authenticated
  with check (private.has_role((select auth.uid()), 'admin'::public.app_role));
create policy "Admins update team members" on public.team_members for update to authenticated
  using (private.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (private.has_role((select auth.uid()), 'admin'::public.app_role));
create policy "Admins delete team members" on public.team_members for delete to authenticated
  using (private.has_role((select auth.uid()), 'admin'::public.app_role));

alter policy "Users can see their own reports" on public.user_reports
  using ((select auth.uid()) = reporter_id or private.has_role((select auth.uid()), 'admin'::public.app_role));
drop policy if exists "Admins can see all reports" on public.user_reports;

drop policy if exists "Admins manage roles" on public.user_roles;
create policy "Admins insert roles" on public.user_roles for insert to authenticated
  with check (private.has_role((select auth.uid()), 'admin'::public.app_role));
create policy "Admins update roles" on public.user_roles for update to authenticated
  using (private.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (private.has_role((select auth.uid()), 'admin'::public.app_role));
create policy "Admins delete roles" on public.user_roles for delete to authenticated
  using (private.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "vr_own_insert" on public.verification_requests;
