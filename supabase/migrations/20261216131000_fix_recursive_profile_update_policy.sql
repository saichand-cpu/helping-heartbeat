-- Break recursive self-reads from the profiles UPDATE policy while preserving
-- protection for premium tier, premium expiry and verified state.
create or replace function private.profile_protected_fields_unchanged(
  _profile_id uuid,
  _premium_tier text,
  _premium_until timestamptz,
  _verified boolean
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, private
as $$
  select _profile_id = auth.uid()
    and exists (
      select 1
      from public.profiles p
      where p.id = _profile_id
        and p.premium_tier is not distinct from _premium_tier
        and p.premium_until is not distinct from _premium_until
        and p.verified is not distinct from _verified
    );
$$;

revoke all on function private.profile_protected_fields_unchanged(uuid,text,timestamptz,boolean) from public, anon;
grant execute on function private.profile_protected_fields_unchanged(uuid,text,timestamptz,boolean) to authenticated, service_role;

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
on public.profiles
for update
to authenticated
using ((select auth.uid()) = id)
with check (
  (select auth.uid()) = id
  and (
    private.has_role((select auth.uid()), 'admin'::public.app_role)
    or (select current_setting('app.bypass_premium_guard'::text, true)) = 'on'
    or private.profile_protected_fields_unchanged(id, premium_tier, premium_until, verified)
  )
);

-- The trigger must use the private role helper (the old public.has_role()
-- function was removed during hardening) and must short-circuit trusted
-- service-role operations before checking admin membership.
create or replace function public.prevent_premium_self_grant()
returns trigger
language plpgsql
set search_path = pg_catalog, public, private
as $$
begin
  if (
    new.verified is distinct from old.verified
    or new.premium_tier is distinct from old.premium_tier
    or new.premium_until is distinct from old.premium_until
  ) then
    if current_setting('app.bypass_premium_guard', true) = 'on'
      or current_user in ('postgres', 'service_role')
      or coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role'
    then
      return new;
    end if;

    if private.has_role(auth.uid(), 'admin'::public.app_role) then
      return new;
    end if;

    raise exception 'Premium fields can only be changed by trusted payment or admin operations';
  end if;

  return new;
end;
$$;
