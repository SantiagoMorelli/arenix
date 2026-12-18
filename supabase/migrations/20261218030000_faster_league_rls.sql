-- Faster read rules (speed fix 3). Who can see what stays the same.
--
-- Before: reading teams, groups, matches, etc. checked each row with policies
-- whose subqueries on tournaments and leagues were themselves checked row by
-- row (nested RLS). Reading one tournament's teams took ~36 ms instead of
-- ~0.3 ms. Each table also had three SELECT policies plus an admin "ALL"
-- policy, all evaluated on every read.
--
-- After: one SELECT policy per table, backed by small SECURITY DEFINER helpers
-- that look the tournament and league up once without nested checks, and the
-- admin policies cover only insert/update/delete (admins are members, so they
-- still see everything they saw). Plus indexes on the columns these reads and
-- checks filter by.
--
-- Visibility, unchanged: players, tournaments and everything under them are
-- visible when the league is public or the person is a member of it (super
-- admins count as members, as in my_league_is_member).

-- ── Indexes ──────────────────────────────────────────────────────────────────
create index if not exists idx_tournaments_league_id         on public.tournaments (league_id);
create index if not exists idx_players_league_id             on public.players (league_id);
create index if not exists idx_players_user_id               on public.players (user_id);
create index if not exists idx_teams_tournament_id           on public.teams (tournament_id);
create index if not exists idx_groups_tournament_id          on public.groups (tournament_id);
create index if not exists idx_knockout_rounds_tournament_id on public.knockout_rounds (tournament_id);
create index if not exists idx_matches_tournament_id         on public.matches (tournament_id);
create index if not exists idx_group_teams_team_id           on public.group_teams (team_id);
create index if not exists idx_team_players_player_id        on public.team_players (player_id);
create index if not exists idx_league_member_roles_user_id   on public.league_member_roles (user_id);

-- ── Helpers ──────────────────────────────────────────────────────────────────
create or replace function public.can_view_league(p_league_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.leagues l where l.id = p_league_id and l.visibility = 'public')
      or public.my_league_is_member(p_league_id)
$$;

create or replace function public.can_view_tournament(p_tournament_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select public.can_view_league(t.league_id) from public.tournaments t where t.id = p_tournament_id
  ), false)
$$;

create or replace function public.can_view_team(p_team_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select public.can_view_tournament(te.tournament_id) from public.teams te where te.id = p_team_id
  ), false)
$$;

create or replace function public.can_view_group(p_group_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select public.can_view_tournament(g.tournament_id) from public.groups g where g.id = p_group_id
  ), false)
$$;

revoke all on function public.can_view_league(uuid)     from public;
revoke all on function public.can_view_tournament(uuid) from public;
revoke all on function public.can_view_team(uuid)       from public;
revoke all on function public.can_view_group(uuid)      from public;
grant execute on function public.can_view_league(uuid)     to anon, authenticated;
grant execute on function public.can_view_tournament(uuid) to anon, authenticated;
grant execute on function public.can_view_team(uuid)       to anon, authenticated;
grant execute on function public.can_view_group(uuid)      to anon, authenticated;

-- ── players, tournaments: one SELECT policy each ────────────────────────────
drop policy if exists "players: anon can view public league" on public.players;
drop policy if exists "players: auth can view public league" on public.players;
drop policy if exists "players: members can view"            on public.players;
create policy "players: can view" on public.players
  for select to anon, authenticated using (public.can_view_league(league_id));

drop policy if exists "tournaments: anon can view public league" on public.tournaments;
drop policy if exists "tournaments: auth can view public league" on public.tournaments;
drop policy if exists "tournaments: members can view"            on public.tournaments;
create policy "tournaments: can view" on public.tournaments
  for select to anon, authenticated using (public.can_view_league(league_id));

-- ── teams, groups, knockout_rounds, matches ─────────────────────────────────
drop policy if exists "teams: anon can view public league" on public.teams;
drop policy if exists "teams: auth can view public league" on public.teams;
drop policy if exists "teams: members can view"            on public.teams;
create policy "teams: can view" on public.teams
  for select to anon, authenticated using (public.can_view_tournament(tournament_id));

drop policy if exists "groups: anon can view public league" on public.groups;
drop policy if exists "groups: auth can view public league" on public.groups;
drop policy if exists "groups: members can view"            on public.groups;
create policy "groups: can view" on public.groups
  for select to anon, authenticated using (public.can_view_tournament(tournament_id));

drop policy if exists "knockout_rounds: anon can view public league" on public.knockout_rounds;
drop policy if exists "knockout_rounds: auth can view public league" on public.knockout_rounds;
drop policy if exists "knockout_rounds: members can view"            on public.knockout_rounds;
create policy "knockout_rounds: can view" on public.knockout_rounds
  for select to anon, authenticated using (public.can_view_tournament(tournament_id));

drop policy if exists "matches: anon can view public league" on public.matches;
drop policy if exists "matches: auth can view public league" on public.matches;
drop policy if exists "matches: members can view"            on public.matches;
create policy "matches: can view" on public.matches
  for select to anon, authenticated using (public.can_view_tournament(tournament_id));

-- ── team_players, group_teams ───────────────────────────────────────────────
drop policy if exists "team_players: anon can view public league" on public.team_players;
drop policy if exists "team_players: auth can view public league" on public.team_players;
drop policy if exists "team_players: members can view"            on public.team_players;
create policy "team_players: can view" on public.team_players
  for select to anon, authenticated using (public.can_view_team(team_id));

drop policy if exists "group_teams: anon can view public league" on public.group_teams;
drop policy if exists "group_teams: auth can view public league" on public.group_teams;
drop policy if exists "group_teams: members can view"            on public.group_teams;
create policy "group_teams: can view" on public.group_teams
  for select to anon, authenticated using (public.can_view_group(group_id));

-- ── Admin "ALL" policies → insert / update / delete only ────────────────────
-- Same conditions as before, word for word; reads are covered above.

drop policy if exists "teams: admin can manage" on public.teams;
create policy "teams: admin can insert" on public.teams for insert with check (
  exists (select 1 from public.tournaments t where t.id = teams.tournament_id and public.my_league_has_role(t.league_id, 'admin')));
create policy "teams: admin can update" on public.teams for update using (
  exists (select 1 from public.tournaments t where t.id = teams.tournament_id and public.my_league_has_role(t.league_id, 'admin')));
create policy "teams: admin can delete" on public.teams for delete using (
  exists (select 1 from public.tournaments t where t.id = teams.tournament_id and public.my_league_has_role(t.league_id, 'admin')));

drop policy if exists "groups: admin can manage" on public.groups;
create policy "groups: admin can insert" on public.groups for insert with check (
  exists (select 1 from public.tournaments t where t.id = groups.tournament_id and public.my_league_has_role(t.league_id, 'admin')));
create policy "groups: admin can update" on public.groups for update using (
  exists (select 1 from public.tournaments t where t.id = groups.tournament_id and public.my_league_has_role(t.league_id, 'admin')));
create policy "groups: admin can delete" on public.groups for delete using (
  exists (select 1 from public.tournaments t where t.id = groups.tournament_id and public.my_league_has_role(t.league_id, 'admin')));

drop policy if exists "knockout_rounds: admin can manage" on public.knockout_rounds;
create policy "knockout_rounds: admin can insert" on public.knockout_rounds for insert with check (
  exists (select 1 from public.tournaments t where t.id = knockout_rounds.tournament_id and public.my_league_has_role(t.league_id, 'admin')));
create policy "knockout_rounds: admin can update" on public.knockout_rounds for update using (
  exists (select 1 from public.tournaments t where t.id = knockout_rounds.tournament_id and public.my_league_has_role(t.league_id, 'admin')));
create policy "knockout_rounds: admin can delete" on public.knockout_rounds for delete using (
  exists (select 1 from public.tournaments t where t.id = knockout_rounds.tournament_id and public.my_league_has_role(t.league_id, 'admin')));

drop policy if exists "team_players: admin can manage" on public.team_players;
create policy "team_players: admin can insert" on public.team_players for insert with check (
  exists (select 1 from public.teams te join public.tournaments t on t.id = te.tournament_id
          where te.id = team_players.team_id and public.my_league_has_role(t.league_id, 'admin')));
create policy "team_players: admin can update" on public.team_players for update using (
  exists (select 1 from public.teams te join public.tournaments t on t.id = te.tournament_id
          where te.id = team_players.team_id and public.my_league_has_role(t.league_id, 'admin')));
create policy "team_players: admin can delete" on public.team_players for delete using (
  exists (select 1 from public.teams te join public.tournaments t on t.id = te.tournament_id
          where te.id = team_players.team_id and public.my_league_has_role(t.league_id, 'admin')));

drop policy if exists "group_teams: admin can manage" on public.group_teams;
create policy "group_teams: admin can insert" on public.group_teams for insert with check (
  exists (select 1 from public.groups g join public.tournaments t on t.id = g.tournament_id
          where g.id = group_teams.group_id and public.my_league_has_role(t.league_id, 'admin')));
create policy "group_teams: admin can update" on public.group_teams for update using (
  exists (select 1 from public.groups g join public.tournaments t on t.id = g.tournament_id
          where g.id = group_teams.group_id and public.my_league_has_role(t.league_id, 'admin')));
create policy "group_teams: admin can delete" on public.group_teams for delete using (
  exists (select 1 from public.groups g join public.tournaments t on t.id = g.tournament_id
          where g.id = group_teams.group_id and public.my_league_has_role(t.league_id, 'admin')));
