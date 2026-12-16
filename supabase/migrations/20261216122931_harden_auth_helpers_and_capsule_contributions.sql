-- Move exposed SECURITY DEFINER authorization helpers to a private schema.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

alter function public.can_view_follow_list(uuid, uuid, text) set schema private;
alter function public.can_view_post(uuid, uuid) set schema private;
alter function public.can_view_profile(uuid, uuid) set schema private;
alter function public.contribute_to_capsule(uuid, integer) set schema private;
alter function public.has_role(uuid, public.app_role) set schema private;
alter function public.is_group_admin(uuid, uuid) set schema private;
alter function public.is_group_member(uuid, uuid) set schema private;

create or replace function private.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer
set search_path = pg_catalog, public, extensions
as $$ select _user_id is not distinct from auth.uid()
  and exists (select 1 from public.user_roles where user_id = auth.uid() and role = _role); $$;

create or replace function private.is_group_admin(_group_id uuid, _user_id uuid)
returns boolean language sql stable security definer
set search_path = pg_catalog, public, extensions
as $$ select _user_id is not distinct from auth.uid()
  and exists (select 1 from public.group_members m where m.group_id = _group_id
    and m.user_id = auth.uid() and m.status = 'active' and m.role in ('admin','owner')); $$;

create or replace function private.is_group_member(_group_id uuid, _user_id uuid)
returns boolean language sql stable security definer
set search_path = pg_catalog, public, extensions
as $$ select _user_id is not distinct from auth.uid()
  and exists (select 1 from public.group_members m where m.group_id = _group_id
    and m.user_id = auth.uid() and m.status = 'active'); $$;

create or replace function private.can_view_follow_list(_owner uuid, _viewer uuid, _which text)
returns boolean language plpgsql stable security definer
set search_path = pg_catalog, public, extensions
as $$
declare setting text;
begin
  if _viewer is null or _viewer is distinct from auth.uid() then return false; end if;
  if _viewer = _owner then return true; end if;
  select case when _which = 'followers' then who_can_view_followers else who_can_view_following end
    into setting from public.profile_privacy where user_id = _owner;
  setting := coalesce(setting, 'everyone');
  if setting = 'everyone' then return true; end if;
  if setting = 'followers' then
    return exists (select 1 from public.follows f where f.follower_id = _viewer and f.followed_id = _owner);
  end if;
  return false;
end;
$$;

create or replace function private.can_view_post(_post_id uuid, _user_id uuid)
returns boolean language sql stable security definer
set search_path = pg_catalog, public, extensions
as $$
  select _user_id is not distinct from auth.uid()
    and exists (select 1 from public.posts p where p.id = _post_id and (
      p.author_id = auth.uid()
      or private.has_role(auth.uid(), 'admin'::public.app_role)
      or (p.group_id is not null and private.is_group_member(p.group_id, auth.uid()))
      or (p.group_id is null and p.visibility = 'public')
      or (p.group_id is null and p.visibility = 'followers' and exists (
        select 1 from public.follows f where f.follower_id = auth.uid() and f.followed_id = p.author_id))
    ));
$$;

create or replace function private.can_view_profile(_owner uuid, _viewer uuid)
returns boolean language sql stable security definer
set search_path = pg_catalog, public, extensions
as $$
  select case
    when _viewer is null or _viewer is distinct from auth.uid() then false
    when _viewer = _owner then true
    when private.has_role(_viewer, 'admin'::public.app_role) then true
    else (select case coalesce(pp.profile_visibility, 'everyone')
      when 'everyone' then true
      when 'followers' then exists (select 1 from public.follows f
        where f.follower_id = _viewer and f.followed_id = _owner)
      else false end
      from (select 1) dummy left join public.profile_privacy pp on pp.user_id = _owner)
  end;
$$;

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.can_view_follow_list(uuid,uuid,text) to anon, authenticated;
grant execute on function private.can_view_post(uuid,uuid) to anon, authenticated;
grant execute on function private.can_view_profile(uuid,uuid) to anon, authenticated;
grant execute on function private.has_role(uuid,public.app_role) to anon, authenticated;
grant execute on function private.is_group_admin(uuid,uuid) to anon, authenticated;
grant execute on function private.is_group_member(uuid,uuid) to anon, authenticated;

create table if not exists private.capsule_contributions (
  id uuid primary key default gen_random_uuid(),
  capsule_id uuid not null references public.time_capsules(id) on delete cascade,
  contributor_id uuid not null references auth.users(id) on delete cascade,
  amount integer not null check (amount between 1 and 100),
  created_at timestamptz not null default now()
);
create index if not exists capsule_contributions_contributor_day_idx
  on private.capsule_contributions (contributor_id, created_at desc);
create index if not exists capsule_contributions_capsule_idx
  on private.capsule_contributions (capsule_id, contributor_id);
revoke all on private.capsule_contributions from public, anon, authenticated;

create or replace function private.contribute_to_capsule(_capsule_id uuid, _amount integer)
returns public.time_capsules language plpgsql security definer
set search_path = pg_catalog, public, private, extensions
as $$
declare
  v_user uuid := auth.uid();
  v_capsule public.time_capsules;
  v_daily_total integer;
  v_capsule_total integer;
begin
  if v_user is null then raise exception 'Must be signed in'; end if;
  if _amount is null or _amount < 1 or _amount > 100 then raise exception 'Contribution must be between 1 and 100 karma'; end if;
  select * into v_capsule from public.time_capsules where id = _capsule_id for update;
  if not found then raise exception 'Capsule not found'; end if;
  if v_capsule.owner_id = v_user then raise exception 'You cannot contribute to your own capsule'; end if;
  if v_capsule.unlocked_at is not null or v_capsule.collected_karma >= v_capsule.goal_karma then
    raise exception 'This capsule has already been unlocked';
  end if;
  select coalesce(sum(amount),0)::integer into v_daily_total
    from private.capsule_contributions
    where contributor_id = v_user and created_at >= date_trunc('day', now());
  if v_daily_total + _amount > 100 then raise exception 'Daily capsule contribution limit is 100 karma'; end if;
  select coalesce(sum(amount),0)::integer into v_capsule_total
    from private.capsule_contributions where contributor_id = v_user and capsule_id = _capsule_id;
  if v_capsule_total + _amount > 100 then raise exception 'Your contribution limit for this capsule is 100 karma'; end if;
  insert into private.capsule_contributions(capsule_id, contributor_id, amount)
    values (_capsule_id, v_user, _amount);
  update public.time_capsules set collected_karma = least(goal_karma, collected_karma + _amount)
    where id = _capsule_id returning * into v_capsule;
  return v_capsule;
end;
$$;
revoke all on function private.contribute_to_capsule(uuid,integer) from public, anon, authenticated;
grant execute on function private.contribute_to_capsule(uuid,integer) to authenticated;

create or replace function public.contribute_to_capsule(_capsule_id uuid, _amount integer)
returns public.time_capsules language sql security invoker
set search_path = pg_catalog, public, private
as $$ select private.contribute_to_capsule(_capsule_id, _amount); $$;
revoke all on function public.contribute_to_capsule(uuid,integer) from public, anon, authenticated;
grant execute on function public.contribute_to_capsule(uuid,integer) to authenticated;

alter extension pg_trgm set schema extensions;
