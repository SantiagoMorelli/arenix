-- Free leagues, 3-tournament cap (2026-12-31).
--
-- Anyone signed in can create a league (the app no longer checks
-- profiles.can_create_league for that; the leagues insert policy never did).
-- What is capped now is tournaments: a league owner can have at most 3
-- tournaments across all the leagues they own, counting finished and open
-- ones (open ones count so leaving them unfinished can't get around the cap).
-- Deleting a tournament frees its place.
--
-- profiles.can_create_league now means "unlimited tournaments": the super
-- admin turns it on per user in Settings. People who had it stay unlimited.
-- Super admins are always unlimited.
--
-- Also: until now, anyone could set is_super_admin or can_create_league on
-- their own profile row (policy "profiles: own row"). A trigger now keeps
-- both columns for the super admin and the server (no auth.uid()) only.

-- 1. Only the super admin (or the server) changes these two columns ─────────
create or replace function public.guard_profile_privileges()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_super_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.is_super_admin    := false;
    new.can_create_league := false;
  elsif new.is_super_admin is distinct from old.is_super_admin
     or new.can_create_league is distinct from old.can_create_league then
    raise exception 'Only the Sandnet admin can change this' using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists guard_profile_privileges on public.profiles;
create trigger guard_profile_privileges
  before insert or update on public.profiles
  for each row execute function public.guard_profile_privileges();

-- 2. How many tournaments an owner has left (null = unlimited) ─────────────
create or replace function public.tournaments_left_for_owner(p_owner uuid)
returns integer language sql stable security definer set search_path = public as $$
  select case
    when coalesce(p.can_create_league, false) or coalesce(p.is_super_admin, false) then null
    else greatest(0, 3 - (
      select count(*)::int
      from public.tournaments t
      join public.leagues l on l.id = t.league_id
      where l.owner_id = p_owner
    ))
  end
  from public.profiles p
  where p.id = p_owner
$$;

revoke execute on function public.tournaments_left_for_owner(uuid) from public, anon, authenticated;

-- 3. The app asks before showing the New tournament wizard ─────────────────
create or replace function public.tournaments_left(p_league_id uuid)
returns integer language plpgsql stable security definer set search_path = public as $$
declare
  v_owner uuid;
begin
  if not public.my_league_has_role(p_league_id, 'admin') then
    raise exception 'League admins only' using errcode = '42501';
  end if;
  if public.is_super_admin() then return null; end if;
  select owner_id into v_owner from public.leagues where id = p_league_id;
  return public.tournaments_left_for_owner(v_owner);
end $$;

revoke execute on function public.tournaments_left(uuid) from public, anon;
grant execute on function public.tournaments_left(uuid) to authenticated;

-- 4. The cap holds in the database too ─────────────────────────────────────
create or replace function public.enforce_tournament_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_owner uuid;
  v_left  integer;
begin
  if auth.uid() is null or public.is_super_admin() then
    return new;
  end if;

  select owner_id into v_owner from public.leagues where id = new.league_id;
  if v_owner is null then return new; end if;

  -- Two tournaments created at the same moment can't both take the last place.
  perform pg_advisory_xact_lock(hashtext('tournament_limit:' || v_owner::text));

  v_left := public.tournaments_left_for_owner(v_owner);
  if v_left is not null and v_left <= 0 then
    raise exception 'tournament_limit_reached'
      using errcode = 'P0001',
            detail  = 'This league owner has reached the free limit of 3 tournaments.';
  end if;
  return new;
end $$;

drop trigger if exists enforce_tournament_limit on public.tournaments;
create trigger enforce_tournament_limit
  before insert on public.tournaments
  for each row execute function public.enforce_tournament_limit();
