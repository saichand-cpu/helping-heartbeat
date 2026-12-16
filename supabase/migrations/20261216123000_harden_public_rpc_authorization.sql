-- Restrict SECURITY DEFINER helper RPCs to the authenticated caller.
-- These functions are used by RLS policies with auth.uid(); preventing callers
-- from supplying another user's UUID closes cross-user boolean probing without
-- breaking the policies that depend on them.

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select _user_id is not distinct from auth.uid()
    and exists (
      select 1 from public.user_roles
      where user_id = auth.uid() and role = _role
    );
$$;

create or replace function public.can_view_follow_list(_owner uuid, _viewer uuid, _which text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  setting text;
begin
  if _viewer is null or _viewer is distinct from auth.uid() then
    return false;
  end if;
  if _viewer = _owner then
    return true;
  end if;

  select case
    when _which = 'followers' then who_can_view_followers
    else who_can_view_following
  end
  into setting
  from public.profile_privacy
  where user_id = _owner;

  setting := coalesce(setting, 'everyone');

  if setting = 'everyone' then return true; end if;
  if setting = 'followers' then
    return exists (
      select 1 from public.follows f
      where f.follower_id = _viewer and f.followed_id = _owner
    );
  end if;
  return false;
end;
$$;

create or replace function public.can_view_post(_post_id uuid, _user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select _user_id is not distinct from auth.uid()
    and exists (
      select 1
      from public.posts p
      where p.id = _post_id
        and (
          p.author_id = auth.uid()
          or public.has_role(auth.uid(), 'admin'::public.app_role)
          or (p.group_id is not null and public.is_group_member(p.group_id, auth.uid()))
          or (p.group_id is null and p.visibility = 'public')
          or (
            p.group_id is null
            and p.visibility = 'followers'
            and exists (
              select 1 from public.follows f
              where f.follower_id = auth.uid() and f.followed_id = p.author_id
            )
          )
        )
    );
$$;

create or replace function public.can_view_profile(_owner uuid, _viewer uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when _viewer is null or _viewer is distinct from auth.uid() then false
    when _viewer = _owner then true
    when public.has_role(_viewer, 'admin'::public.app_role) then true
    else (
      select case coalesce(pp.profile_visibility, 'everyone')
        when 'everyone' then true
        when 'followers' then exists (
          select 1 from public.follows f
          where f.follower_id = _viewer and f.followed_id = _owner
        )
        else false
      end
      from (select 1) dummy
      left join public.profile_privacy pp on pp.user_id = _owner
    )
  end;
$$;

create or replace function public.is_group_admin(_group_id uuid, _user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select _user_id is not distinct from auth.uid()
    and exists (
      select 1 from public.group_members m
      where m.group_id = _group_id
        and m.user_id = auth.uid()
        and m.status = 'active'
        and m.role in ('admin', 'owner')
    );
$$;

create or replace function public.is_group_member(_group_id uuid, _user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select _user_id is not distinct from auth.uid()
    and exists (
      select 1 from public.group_members m
      where m.group_id = _group_id
        and m.user_id = auth.uid()
        and m.status = 'active'
    );
$$;
