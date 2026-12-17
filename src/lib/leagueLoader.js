/**
 * leagueLoader — loads a league in the same shape as getLeagueById (players +
 * tournaments only), with any Supabase client passed in. Used by the server
 * endpoint api/story-export.js, which cannot import leagueService (that one is
 * tied to the browser client and Vite env).
 *
 * Keep the field mapping in step with normalizePlayer / normalizeTournament /
 * normalizeMatch in src/services/leagueService.js.
 */

function player(row) {
  const linked = row.profiles
  return {
    id:          row.id,
    name:        row.name,
    fullName:    linked?.full_name ?? row.name,
    nickname:    linked?.nickname ?? null,
    displayName: (linked?.nickname || linked?.full_name) || row.name,
    country:     linked?.country ?? row.country ?? null,
    sex:         row.sex ?? null,
    level:       row.level,
    wins:        row.wins,
    losses:      row.losses,
    points:      row.points,
    elo:         row.elo,
    userId:      row.user_id,
    leagueId:    row.league_id,
  }
}

function match(m) {
  return {
    id: m.id, team1: m.team1_id, team2: m.team2_id, score1: m.score1, score2: m.score2,
    winner: m.winner_id, played: m.played, log: m.log, sets: m.sets, createdAt: m.created_at,
    startedAt: m.scorer_started_at ?? null,
  }
}

async function tournament(client, row) {
  const tid = row.id
  const [teamsRes, groupsRes, koRes, matchesRes] = await Promise.all([
    client.from('teams').select('*, team_players(player_id)').eq('tournament_id', tid),
    client.from('groups').select('*, group_teams(team_id)').eq('tournament_id', tid).order('sort_order'),
    client.from('knockout_rounds').select('*').eq('tournament_id', tid).order('sort_order'),
    client.from('matches').select('*').eq('tournament_id', tid).order('created_at'),
  ])
  for (const r of [teamsRes, groupsRes, koRes, matchesRes]) if (r.error) throw r.error
  const all = matchesRes.data || []
  const rounds = (koRes.data || []).map(r => ({
    id: r.round_key, name: r.name,
    matches: all.filter(m => m.knockout_round_id === r.id).map(match),
  }))
  return {
    id: row.id, name: row.name, date: row.date, teamSize: row.team_size, setsPerMatch: row.sets_per_match,
    phase: row.phase, status: row.status, elo_processed: row.elo_processed, elo_log: row.elo_log,
    elo_adjustments: row.elo_adjustments ?? null,
    winnerTeamId: row.winner_team_id,
    tieBreakerConfig: row.tie_breaker_config ?? { tieBreakerMode: 'id', seedMap: {}, drawMap: {} },
    scoringConfig: row.scoring_config ?? null,
    teams: (teamsRes.data || []).map(t => ({
      id: t.id, name: t.name, wins: t.wins, losses: t.losses, points: t.points,
      players: (t.team_players || []).map(tp => tp.player_id),
      serveOrder: Array.isArray(t.serve_order) ? t.serve_order : [],
    })),
    groups: (groupsRes.data || []).map(g => ({
      id: g.id, name: g.name, teamIds: (g.group_teams || []).map(gt => gt.team_id),
      matches: all.filter(m => m.group_id === g.id).map(match),
    })),
    knockout: rounds.length ? { rounds } : undefined,
    matches: all.filter(m => m.source_type === 'freeplay').map(match),
  }
}

export async function loadLeague(client, leagueId) {
  const [leagueRes, playersRes, tournamentsRes] = await Promise.all([
    client.from('leagues').select('*').eq('id', leagueId).single(),
    client.from('players').select('*, profiles!players_user_id_fkey(nickname, full_name, country, avatar_url, gender)').eq('league_id', leagueId).order('created_at', { ascending: true }),
    client.from('tournaments').select('*').eq('league_id', leagueId).order('created_at', { ascending: true }),
  ])
  for (const r of [leagueRes, playersRes, tournamentsRes]) if (r.error) throw r.error
  const l = leagueRes.data
  return {
    id: l.id, name: l.name, season: l.season, location: l.location || '', visibility: l.visibility || 'public',
    scoringConfig: l.scoring_config ?? null,
    players: (playersRes.data || []).map(player),
    tournaments: await Promise.all((tournamentsRes.data || []).map(t => tournament(client, t))),
  }
}
