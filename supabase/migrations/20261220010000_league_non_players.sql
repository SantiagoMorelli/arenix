-- "I don't play in this league" (2026-12-20).
--
-- A league member without a player (an admin who only organises, a camera
-- operator, ...) sees "Find your player" on the league home until they pick
-- one. This lets them say they don't play, which hides that card for them in
-- that league on every phone. Picking or adding a player later still works:
-- having a player always wins over this mark in the app.
--
-- People read only their own marks; only the function below writes them.

create table if not exists public.league_non_players (
  league_id  uuid not null references public.leagues(id)  on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (league_id, user_id)
);

alter table public.league_non_players enable row level security;

drop policy if exists "league_non_players: own can view" on public.league_non_players;
create policy "league_non_players: own can view" on public.league_non_players
  for select using (user_id = auth.uid());
-- No insert/update/delete policies: only set_league_not_playing writes it.

create or replace function public.set_league_not_playing(p_league_id uuid, p_not_playing boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Log in first' using errcode = '28000'; end if;
  if not public.my_league_is_member(p_league_id) then
    raise exception 'Join the league first' using errcode = '42501';
  end if;

  if p_not_playing then
    insert into public.league_non_players (league_id, user_id)
    values (p_league_id, v_uid)
    on conflict do nothing;
  else
    delete from public.league_non_players
     where league_id = p_league_id and user_id = v_uid;
  end if;
end $$;

revoke all on function public.set_league_not_playing(uuid, boolean) from public, anon;
grant execute on function public.set_league_not_playing(uuid, boolean) to authenticated;
grant select on public.league_non_players to authenticated;
