-- One request for a whole league (speed fix 2).
--
-- get_league_full returns, in one round trip, everything getLeagueById used
-- to fetch with 5 + 4-per-tournament requests: the league, its members and
-- their permissions, its players, and every tournament with its teams,
-- groups, knockout rounds and matches. Rows come in the same shape as the
-- PostgREST selects in src/services/leagueService.js, so the app's
-- normalizers read them unchanged.
--
-- It runs as its owner (SECURITY DEFINER) so the rows are read once instead
-- of being checked row by row, and it applies the same visibility as the
-- tables' SELECT policies:
--   * the league row: visible to everyone (policy "leagues: any auth user can
--     view by invite code" is `true`);
--   * players, tournaments and everything under them: public league or member;
--   * members and permissions: members only;
--   * profiles: visible to everyone (policy "profiles: any member can view").
-- If those policies change, change this function with them.
--
-- The app falls back to the old requests while this function doesn't exist,
-- so the code can ship before this SQL runs.

create or replace function public.get_league_full(p_league_id uuid, p_with_logs boolean default false)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_league   public.leagues%rowtype;
  v_member   boolean;
  v_can_view boolean;
begin
  select * into v_league from public.leagues where id = p_league_id;
  if not found then
    return null;
  end if;

  v_member   := public.my_league_is_member(p_league_id);
  v_can_view := v_league.visibility = 'public' or v_member;

  return jsonb_build_object(
    'league', to_jsonb(v_league),

    'members', case when not v_member then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id',    r.user_id,
        'role',       r.role,
        'granted_at', r.granted_at,
        'profiles',   case when pr.id is null then null else
                        jsonb_build_object('full_name', pr.full_name, 'avatar_url', pr.avatar_url) end
      ))
      from public.league_member_roles r
      left join public.profiles pr on pr.id = r.user_id
      where r.league_id = p_league_id
    ), '[]'::jsonb) end,

    'permissions', case when not v_member then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('user_id', p.user_id, 'permission', p.permission))
      from public.league_member_permissions p
      where p.league_id = p_league_id
    ), '[]'::jsonb) end,

    'players', case when not v_can_view then '[]'::jsonb else coalesce((
      select jsonb_agg(
        to_jsonb(pl) || jsonb_build_object('profiles', case when pr.id is null then null else
          jsonb_build_object(
            'nickname',   pr.nickname,
            'full_name',  pr.full_name,
            'country',    pr.country,
            'avatar_url', pr.avatar_url,
            'gender',     pr.gender
          ) end)
        order by pl.created_at)
      from public.players pl
      left join public.profiles pr on pr.id = pl.user_id
      where pl.league_id = p_league_id
    ), '[]'::jsonb) end,

    'tournaments', case when not v_can_view then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
        'row', to_jsonb(t),

        'teams', coalesce((
          select jsonb_agg(to_jsonb(te) || jsonb_build_object('team_players', coalesce((
            select jsonb_agg(jsonb_build_object('player_id', tp.player_id))
            from public.team_players tp where tp.team_id = te.id
          ), '[]'::jsonb)))
          from public.teams te where te.tournament_id = t.id
        ), '[]'::jsonb),

        'groups', coalesce((
          select jsonb_agg(to_jsonb(g) || jsonb_build_object('group_teams', coalesce((
            select jsonb_agg(jsonb_build_object('team_id', gt.team_id))
            from public.group_teams gt where gt.group_id = g.id
          ), '[]'::jsonb)) order by g.sort_order)
          from public.groups g where g.tournament_id = t.id
        ), '[]'::jsonb),

        'knockout_rounds', coalesce((
          select jsonb_agg(to_jsonb(k) order by k.sort_order)
          from public.knockout_rounds k where k.tournament_id = t.id
        ), '[]'::jsonb),

        -- Without the point-by-point log unless asked (most of the bytes).
        'matches', coalesce((
          select jsonb_agg(
            case when p_with_logs then to_jsonb(m) else jsonb_build_object(
              'id',                m.id,
              'tournament_id',     m.tournament_id,
              'source_type',       m.source_type,
              'group_id',          m.group_id,
              'knockout_round_id', m.knockout_round_id,
              'team1_id',          m.team1_id,
              'team2_id',          m.team2_id,
              'score1',            m.score1,
              'score2',            m.score2,
              'winner_id',         m.winner_id,
              'played',            m.played,
              'sets',              m.sets,
              'created_at',        m.created_at,
              'scorer_started_at', m.scorer_started_at
            ) end
            order by m.created_at)
          from public.matches m where m.tournament_id = t.id
        ), '[]'::jsonb)
      ) order by t.created_at)
      from public.tournaments t
      where t.league_id = p_league_id
    ), '[]'::jsonb) end
  );
end;
$$;

revoke all on function public.get_league_full(uuid, boolean) from public;
grant execute on function public.get_league_full(uuid, boolean) to anon, authenticated;
