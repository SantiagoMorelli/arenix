-- Players find themselves in a league (2026-12-20).
--
-- After joining with the invite link, a member can:
--   1. say they are one of the league's players that has no account yet.
--      That stays PENDING until a league admin accepts or rejects it, because
--      it hands them that player's matches and Elo;
--   2. or, if they aren't on the list, create their own player in the league
--      right away (no matches, no Elo to protect). It is NOT added to any
--      tournament: only an admin puts players in tournaments.
--
-- Everything goes through the SECURITY DEFINER functions below, which check
-- membership, admin role and "one player per person per league". The table
-- itself only lets people read their own requests (admins: their league's)
-- and nobody writes it directly. Players' own policies are unchanged.

create table if not exists public.player_claims (
  id          uuid primary key default gen_random_uuid(),
  league_id   uuid not null references public.leagues(id)  on delete cascade,
  player_id   uuid not null references public.players(id)  on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  status      text not null default 'pending'
              check (status in ('pending', 'accepted', 'rejected')),
  created_at  timestamptz not null default now(),
  decided_at  timestamptz,
  decided_by  uuid references public.profiles(id) on delete set null
);

-- One open request per person per league.
create unique index if not exists player_claims_one_pending_per_user
  on public.player_claims (league_id, user_id) where status = 'pending';
create index if not exists idx_player_claims_league_status on public.player_claims (league_id, status);
create index if not exists idx_player_claims_player        on public.player_claims (player_id);

alter table public.player_claims enable row level security;

drop policy if exists "player_claims: own or league admin can view" on public.player_claims;
create policy "player_claims: own or league admin can view" on public.player_claims
  for select using (user_id = auth.uid() or public.my_league_has_role(league_id, 'admin'));
-- No insert/update/delete policies: only the functions below write it.

-- ── Say "that's me" for a player without an account ──────────────────────────
create or replace function public.claim_player(p_player_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid    uuid := auth.uid();
  v_player public.players%rowtype;
  v_id     uuid;
begin
  if v_uid is null then raise exception 'Log in first' using errcode = '28000'; end if;

  select * into v_player from public.players where id = p_player_id;
  if not found then raise exception 'That player no longer exists' using errcode = 'P0002'; end if;

  if not public.my_league_is_member(v_player.league_id) then
    raise exception 'Join the league first' using errcode = '42501';
  end if;
  if v_player.user_id is not null then
    raise exception 'That player already has an account' using errcode = '23505';
  end if;
  if exists (select 1 from public.players where league_id = v_player.league_id and user_id = v_uid) then
    raise exception 'You already have a player in this league' using errcode = '23505';
  end if;

  -- Changing their mind: an open request for another player is replaced.
  delete from public.player_claims
   where league_id = v_player.league_id and user_id = v_uid and status = 'pending';

  insert into public.player_claims (league_id, player_id, user_id)
  values (v_player.league_id, v_player.id, v_uid)
  returning id into v_id;
  return v_id;
end $$;

-- ── Not on the list: create my own player (no tournament) ───────────────────
create or replace function public.create_own_player(p_league_id uuid, p_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid  uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_id   uuid;
begin
  if v_uid is null then raise exception 'Log in first' using errcode = '28000'; end if;
  if not public.my_league_is_member(p_league_id) then
    raise exception 'Join the league first' using errcode = '42501';
  end if;
  if length(v_name) < 1 or length(v_name) > 40 then
    raise exception 'Write a name of 1 to 40 characters' using errcode = '22023';
  end if;
  if exists (select 1 from public.players where league_id = p_league_id and user_id = v_uid) then
    raise exception 'You already have a player in this league' using errcode = '23505';
  end if;

  -- A pending "that's me" request would clash with having your own player.
  delete from public.player_claims
   where league_id = p_league_id and user_id = v_uid and status = 'pending';

  insert into public.players (league_id, user_id, name)
  values (p_league_id, v_uid, v_name)
  returning id into v_id;
  return v_id;
end $$;

-- ── Withdraw my open request ─────────────────────────────────────────────────
create or replace function public.cancel_player_claim(p_claim_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.player_claims
   where id = p_claim_id and user_id = auth.uid() and status = 'pending';
end $$;

-- ── Admin: accept or reject a request ────────────────────────────────────────
create or replace function public.decide_player_claim(p_claim_id uuid, p_accept boolean)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_claim public.player_claims%rowtype;
begin
  select * into v_claim from public.player_claims where id = p_claim_id for update;
  if not found then raise exception 'That request no longer exists' using errcode = 'P0002'; end if;
  if not public.my_league_has_role(v_claim.league_id, 'admin') then
    raise exception 'Only a league admin can do this' using errcode = '42501';
  end if;
  if v_claim.status <> 'pending' then
    return v_claim.status; -- already decided (e.g. by another admin)
  end if;

  if p_accept then
    -- Still free, and the person still has no player here?
    if exists (select 1 from public.players where id = v_claim.player_id and user_id is not null) then
      raise exception 'That player already has an account' using errcode = '23505';
    end if;
    if exists (select 1 from public.players where league_id = v_claim.league_id and user_id = v_claim.user_id) then
      raise exception 'This person already has a player in the league' using errcode = '23505';
    end if;

    update public.players set user_id = v_claim.user_id where id = v_claim.player_id;
    update public.player_claims
       set status = 'accepted', decided_at = now(), decided_by = auth.uid()
     where id = v_claim.id;
    -- Anyone else waiting for the same player is turned down.
    update public.player_claims
       set status = 'rejected', decided_at = now(), decided_by = auth.uid()
     where player_id = v_claim.player_id and status = 'pending';
    return 'accepted';
  else
    update public.player_claims
       set status = 'rejected', decided_at = now(), decided_by = auth.uid()
     where id = v_claim.id;
    return 'rejected';
  end if;
end $$;

revoke all on function public.claim_player(uuid)                 from public, anon;
revoke all on function public.create_own_player(uuid, text)      from public, anon;
revoke all on function public.cancel_player_claim(uuid)          from public, anon;
revoke all on function public.decide_player_claim(uuid, boolean) from public, anon;
grant execute on function public.claim_player(uuid)                 to authenticated;
grant execute on function public.create_own_player(uuid, text)      to authenticated;
grant execute on function public.cancel_player_claim(uuid)          to authenticated;
grant execute on function public.decide_player_claim(uuid, boolean) to authenticated;
grant select on public.player_claims to authenticated;
