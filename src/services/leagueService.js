/**
 * leagueService — all Supabase calls for leagues.
 *
 * Returns data normalized to match the legacy localStorage shape so that
 * existing components work without modification.
 */
import { supabase } from '../lib/supabase'
import { createLogCache } from '../lib/matchLogs'

// ── Normalizers ──────────────────────────────────────────────────────────────

function normalizeLeague(row) {
  return {
    id:            row.id,
    name:          row.name,
    season:        row.season,
    location:      row.location    || '',
    visibility:    row.visibility  || 'public',
    inviteCode:    row.invite_code,
    slug:          row.slug ?? null,
    ownerId:       row.owner_id,
    createdAt:     row.created_at,
    scoringConfig: row.scoring_config ?? null,
    logoUrl:       row.logo_url ?? null,
    bannerUrl:     row.banner_url ?? null,
    bannerStyle:   row.banner_style === 'compact' ? 'compact' : 'pinned',
    // filled in by getLeagueById with sub-queries:
    players:       row.players     || [],
    tournaments:   row.tournaments || [],
    members:       row.members     || [],
  }
}

// ── Queries ───────────────────────────────────────────────────────────────────

/**
 * Fetch all leagues the current user is a member of.
 * Returns an array of normalized league objects (shallow — no nested data).
 * Multiple role rows per league are collapsed into a single entry.
 */
export async function getMyLeagues() {
  // The session stored on the phone is enough to know who is asking: no extra
  // trip to the auth server (getUser) before the query. The database still
  // checks the signed token on every request, so this trusts nothing new.
  const { data: { session } } = await supabase.auth.getSession()
  const userId = session?.user?.id
  if (!userId) return []

  // player_count rides along in the same request (no extra trip): it is the
  // small line under each league's name on Home. If the count is ever
  // refused, the list still loads without it.
  const query = select => supabase
    .from('league_member_roles')
    .select(select)
    .eq('user_id', userId)
    .order('granted_at', { ascending: true })
  let { data, error } = await query('league_id, role, granted_at, leagues(*, player_count:players(count))')
  if (error) ({ data, error } = await query('league_id, role, granted_at, leagues(*)'))

  if (error) throw error

  // Collapse multiple role rows per league into one entry
  const leagueMap = new Map()
  for (const row of data || []) {
    if (!leagueMap.has(row.league_id)) {
      leagueMap.set(row.league_id, {
        ...normalizeLeague(row.leagues),
        playerCount: row.leagues?.player_count?.[0]?.count ?? null,
        myRole:  row.role,
        myRoles: [row.role],
      })
    } else {
      leagueMap.get(row.league_id).myRoles.push(row.role)
    }
  }
  // Promote myRole to the highest-privilege role in myRoles
  const roleRank = { admin: 2, scorer: 1, member: 0 }
  for (const entry of leagueMap.values()) {
    entry.myRole = entry.myRoles.reduce((best, r) =>
      (roleRank[r] ?? 0) > (roleRank[best] ?? 0) ? r : best
    , entry.myRole)
  }
  return [...leagueMap.values()]
}

/**
 * Fetch the leagues a given user belongs to (same shape as getMyLeagues but
 * for an arbitrary userId — used by admin player profile view).
 */
export async function getLeaguesByUserId(userId) {
  const { data, error } = await supabase
    .from('league_member_roles')
    .select('league_id, role, granted_at, leagues(*)')
    .eq('user_id', userId)
    .order('granted_at', { ascending: true })

  if (error) throw error

  const leagueMap = new Map()
  for (const row of data || []) {
    if (!leagueMap.has(row.league_id)) {
      leagueMap.set(row.league_id, {
        ...normalizeLeague(row.leagues),
        myRole:  row.role,
        myRoles: [row.role],
      })
    } else {
      leagueMap.get(row.league_id).myRoles.push(row.role)
    }
  }
  const roleRank = { admin: 2, scorer: 1, member: 0 }
  for (const entry of leagueMap.values()) {
    entry.myRole = entry.myRoles.reduce((best, r) =>
      (roleRank[r] ?? 0) > (roleRank[best] ?? 0) ? r : best
    , entry.myRole)
  }
  return [...leagueMap.values()]
}

/**
 * Fetch a single league with full nested data:
 * players, tournaments (with teams + groups + knockout + matches).
 *
 * Matches come without their point-by-point log (`log` is left undefined),
 * which is most of the bytes: screens that read logs get them with
 * loadLeagueLogs / useLeagueWithLogs. Pass { withLogs: true } to load them in
 * the same request (the profile stats hooks, which read every log anyway).
 */
export async function getLeagueById(leagueId, { withLogs = false } = {}) {
  if (leagueRpcAvailable) {
    const { data, error } = await supabase.rpc('get_league_full', {
      p_league_id: leagueId,
      p_with_logs: withLogs,
    })
    if (!error) {
      if (!data) {
        const notFound = new Error('League not found')
        notFound.code = 'LEAGUE_NOT_FOUND'
        throw notFound
      }
      return buildLeague({
        leagueRow:   data.league,
        members:     data.members,
        players:     data.players,
        permissions: data.permissions,
        tournaments: (data.tournaments || []).map(t => buildTournament({
          row:      t.row,
          teams:    t.teams,
          groups:   t.groups,
          koRounds: t.knockout_rounds,
          matches:  t.matches,
        })),
      })
    }
    // The SQL that adds get_league_full hasn't run yet: use the old requests
    // for the rest of this session. Any other error is a real one.
    if (!isMissingFunction(error)) throw error
    leagueRpcAvailable = false
  }
  return getLeagueByIdRequests(leagueId, { withLogs })
}

// One request (get_league_full) while the database has it; set to false the
// first time it's missing, so the app works before that SQL runs.
let leagueRpcAvailable = true

// PostgREST: function not in its schema cache / Postgres: undefined function.
function isMissingFunction(error) {
  return error?.code === 'PGRST202' || error?.code === '42883'
}

/** The old way: 5 requests, then 4 per tournament. */
async function getLeagueByIdRequests(leagueId, { withLogs = false } = {}) {
  const [leagueRes, membersRes, playersRes, tournamentsRes, permissionsRes] = await Promise.all([
    supabase.from('leagues').select('*').eq('id', leagueId).single(),
    supabase.from('league_member_roles').select('user_id, role, granted_at, profiles(full_name, avatar_url)').eq('league_id', leagueId),
    supabase.from('players').select('*, profiles!players_user_id_fkey(nickname, full_name, country, avatar_url, gender)').eq('league_id', leagueId).order('created_at', { ascending: true }),
    supabase.from('tournaments').select('*').eq('league_id', leagueId).order('created_at', { ascending: true }),
    supabase.from('league_member_permissions').select('user_id, permission').eq('league_id', leagueId),
  ])

  if (leagueRes.error) throw leagueRes.error

  const tournaments = await Promise.all(
    (tournamentsRes.data || []).map(t => fetchTournament(t, withLogs))
  )

  return buildLeague({
    leagueRow:   leagueRes.data,
    members:     membersRes.data,
    players:     playersRes.data,
    permissions: permissionsRes.data,
    tournaments,
  })
}

/** The league object the screens use, from raw rows (either way of fetching). */
function buildLeague({ leagueRow, members: memberRows, players: playerRows, permissions, tournaments }) {
  const players = (playerRows || []).map(normalizePlayer)

  // Collapse multiple role rows per member into one entry with roles array
  const memberMap = new Map()
  for (const m of memberRows || []) {
    if (!memberMap.has(m.user_id)) {
      memberMap.set(m.user_id, {
        userId:      m.user_id,
        role:        m.role,
        roles:       [m.role],
        joinedAt:    m.granted_at,
        fullName:    m.profiles?.full_name || '',
        avatarUrl:   m.profiles?.avatar_url || null,
        permissions: new Set(),
      })
    } else {
      memberMap.get(m.user_id).roles.push(m.role)
    }
  }
  for (const p of permissions || []) {
    memberMap.get(p.user_id)?.permissions.add(p.permission)
  }
  const members = [...memberMap.values()]

  return {
    ...normalizeLeague(leagueRow),
    players,
    tournaments,
    members,
  }
}

/**
 * Create a new league. Automatically adds the creator as 'admin' member.
 */
export async function createLeague({ name, location = '', visibility = 'public', season = '2026' }) {
  const { data: { user } } = await supabase.auth.getUser()

  const { data: league, error } = await supabase
    .from('leagues')
    .insert({ name, location: location || null, visibility, season, owner_id: user.id })
    .select()
    .single()

  if (error) throw error

  // Role + permissions are assigned by the on_league_created DB trigger (primary).
  // The upserts below are a client-side safety net for environments where the
  // trigger hasn't been deployed yet — ON CONFLICT DO NOTHING makes them idempotent.
  await Promise.all([
    supabase.from('league_member_roles').upsert(
      { league_id: league.id, user_id: user.id, role: 'admin' },
      { onConflict: 'league_id,user_id,role' }
    ),
    supabase.from('league_member_permissions').upsert(
      ['manage_league', 'create_tournament', 'invite_players', 'score_match', 'edit_profile']
        .map(permission => ({ league_id: league.id, user_id: user.id, permission })),
      { onConflict: 'league_id,user_id,permission' }
    ),
  ])

  return normalizeLeague(league)
}

/**
 * Join a public league as a regular member.
 * Prefer inviteService.joinLeague for the full flow (roles and permissions).
 */
export async function joinLeague(leagueId) {
  const { data: { user } } = await supabase.auth.getUser()

  const { data: existing } = await supabase
    .from('league_member_roles')
    .select('role')
    .eq('league_id', leagueId)
    .eq('user_id', user.id)
    .limit(1)
    .single()

  if (existing) return { role: existing.role, alreadyMember: true }

  const { error } = await supabase
    .from('league_member_roles')
    .insert({ league_id: leagueId, user_id: user.id, role: 'member' })
  if (error) throw error
  return { role: 'member', alreadyMember: false }
}

/**
 * Fetch public leagues with their tournaments and player/team counts.
 * Used by the Landing page — no auth required.
 */
export async function getPublicLeagues() {
  // logo_url is asked for too; until that column exists the list loads without it.
  const query = select => supabase
    .from('leagues')
    .select(select)
    .eq('visibility', 'public')
    .order('created_at', { ascending: false })
  let { data: leagues, error } = await query('id, name, location, season, invite_code, logo_url')
  if (error) ({ data: leagues, error } = await query('id, name, location, season, invite_code'))

  if (error) throw error
  if (!leagues?.length) return []

  const leagueIds = leagues.map(l => l.id)

  const [playersRes, tournamentsRes] = await Promise.all([
    supabase.from('players').select('id, league_id').in('league_id', leagueIds),
    supabase.from('tournaments')
      .select('id, name, date, status, phase, league_id')
      .in('league_id', leagueIds)
      .order('created_at', { ascending: true }),
  ])

  const tourIds = (tournamentsRes.data || []).map(t => t.id)
  const teamsRes = tourIds.length
    ? await supabase.from('teams').select('id, tournament_id').in('tournament_id', tourIds)
    : { data: [] }

  const playersByLeague = {}
  for (const p of playersRes.data || []) {
    playersByLeague[p.league_id] = (playersByLeague[p.league_id] || 0) + 1
  }

  const teamsByTournament = {}
  for (const t of teamsRes.data || []) {
    teamsByTournament[t.tournament_id] = (teamsByTournament[t.tournament_id] || 0) + 1
  }

  const toursByLeague = {}
  for (const t of tournamentsRes.data || []) {
    if (!toursByLeague[t.league_id]) toursByLeague[t.league_id] = []
    toursByLeague[t.league_id].push({
      id:     t.id,
      name:   t.name,
      date:   t.date,
      status: t.status,
      phase:  t.phase,
      teams:  teamsByTournament[t.id] || 0,
    })
  }

  return leagues.map(l => ({
    id:          l.id,
    name:        l.name,
    city:        l.location || '',
    season:      l.season,
    inviteCode:  l.invite_code,
    logoUrl:     l.logo_url ?? null,
    playerCount: playersByLeague[l.id] || 0,
    tournaments: toursByLeague[l.id]   || [],
  }))
}

/**
 * League id of the current user's most recently played match, or null.
 *
 * Matches carry no user_id/league_id, so participation is resolved through
 * players (user_id) → team_players → teams → matches → tournaments (league_id).
 */
export async function getLastPlayedLeagueId() {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: players, error: pErr } = await supabase
    .from('players')
    .select('id')
    .eq('user_id', user.id)
  if (pErr) throw pErr
  const playerIds = (players || []).map(p => p.id)
  if (!playerIds.length) return null

  const { data: tps, error: tpErr } = await supabase
    .from('team_players')
    .select('team_id')
    .in('player_id', playerIds)
  if (tpErr) throw tpErr
  const teamIds = [...new Set((tps || []).map(t => t.team_id))]
  if (!teamIds.length) return null

  const list = teamIds.join(',')
  const { data: match, error: mErr } = await supabase
    .from('matches')
    .select('created_at, tournaments!inner(league_id)')
    .or(`team1_id.in.(${list}),team2_id.in.(${list})`)
    .eq('played', true)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (mErr) throw mErr
  return match?.tournaments?.league_id ?? null
}

/**
 * Update editable league fields (name, location, visibility).
 */
export async function updateLeague(leagueId, { name, location, visibility }) {
  const patch = {}
  if (name       !== undefined) patch.name       = name
  if (location   !== undefined) patch.location   = location || null
  if (visibility !== undefined) patch.visibility = visibility

  const { data, error } = await supabase
    .from('leagues')
    .update(patch)
    .eq('id', leagueId)
    .select()
    .single()

  if (error) throw error
  return normalizeLeague(data)
}

// ── Internal helpers ──────────────────────────────────────────────────────────

function normalizePlayer(row) {
  const linked = row.profiles
  return {
    id:          row.id,
    name:        row.name,
    fullName:    linked?.full_name ?? row.name,
    nickname:    linked?.nickname  ?? null,
    displayName: (linked?.nickname || linked?.full_name) || row.name,
    country:     linked?.country ?? row.country ?? null,
    avatarUrl:   linked?.avatar_url ?? null,
    sex:         row.sex ?? null,
    gender:      linked?.gender   ?? null,
    level:       row.level,
    wins:        row.wins,
    losses:      row.losses,
    points:      row.points,
    elo:         row.elo,
    userId:      row.user_id,
    leagueId:    row.league_id,
  }
}

/**
 * Build a tournament object that matches the legacy localStorage shape:
 * { id, name, date, teamSize, setsPerMatch, phase, status, teams, groups, knockout, matches }
 */
// Every column buildTournament / normalizeMatch read, without the log.
// (get_league_full returns the same columns.)
const MATCH_COLUMNS = 'id, tournament_id, source_type, group_id, knockout_round_id, team1_id, team2_id, score1, score2, winner_id, played, sets, created_at, scorer_started_at'

async function fetchTournament(row, withLogs = false) {
  const tid = row.id

  const [teamsRes, groupsRes, koRoundsRes, matchesRes] = await Promise.all([
    supabase.from('teams').select('*, team_players(player_id)').eq('tournament_id', tid),
    supabase.from('groups').select('*, group_teams(team_id)').eq('tournament_id', tid).order('sort_order'),
    supabase.from('knockout_rounds').select('*').eq('tournament_id', tid).order('sort_order'),
    supabase.from('matches').select(withLogs ? '*' : MATCH_COLUMNS).eq('tournament_id', tid).order('created_at'),
  ])

  return buildTournament({
    row,
    teams:    teamsRes.data,
    groups:   groupsRes.data,
    koRounds: koRoundsRes.data,
    matches:  matchesRes.data,
  })
}

function buildTournament({ row, teams: teamRows, groups: groupRows, koRounds, matches }) {
  // Build teams (with player id arrays matching the legacy shape)
  const teams = (teamRows || []).map(t => ({
    id:         t.id,
    name:       t.name,
    wins:       t.wins,
    losses:     t.losses,
    points:     t.points,
    players:    (t.team_players || []).map(tp => tp.player_id),
    serveOrder: Array.isArray(t.serve_order) ? t.serve_order : [],
  }))

  const allMatches = matches || []

  // Build groups
  const groups = (groupRows || []).map(g => ({
    id:      g.id,
    name:    g.name,
    teamIds: (g.group_teams || []).map(gt => gt.team_id),
    matches: allMatches
      .filter(m => m.group_id === g.id)
      .map(normalizeMatch),
  }))

  // Build knockout
  const rounds = (koRounds || []).map(r => ({
    id:      r.round_key,
    name:    r.name,
    matches: allMatches
      .filter(m => m.knockout_round_id === r.id)
      .map(normalizeMatch),
  }))
  const knockout = rounds.length ? { rounds } : undefined

  // Free-play matches (source_type === 'freeplay', no group/round)
  const fpMatches = allMatches
    .filter(m => m.source_type === 'freeplay')
    .map(normalizeMatch)

  return {
    id:               row.id,
    name:             row.name,
    date:             row.date,
    teamSize:         row.team_size,
    setsPerMatch:     row.sets_per_match,
    phase:            row.phase,
    status:           row.status,
    elo_processed:    row.elo_processed,
    elo_log:          row.elo_log,
    elo_adjustments:  row.elo_adjustments ?? null,
    winnerTeamId:     row.winner_team_id,
    tieBreakerConfig: row.tie_breaker_config ?? { tieBreakerMode: 'id', seedMap: {}, drawMap: {} },
    scoringConfig:    row.scoring_config ?? null,
    teams,
    groups,
    knockout,
    matches:          fpMatches,
    // Supabase row id of each knockout round (needed for saving match results)
    _knockoutRoundDbIds: Object.fromEntries(
      (koRounds || []).map(r => [r.round_key, r.id])
    ),
    _groupDbIds: Object.fromEntries(
      (groupRows || []).map(g => [g.id, g.id])
    ),
  }
}

function normalizeMatch(m) {
  return {
    id:        m.id,
    team1:     m.team1_id,
    team2:     m.team2_id,
    score1:    m.score1,
    score2:    m.score2,
    winner:    m.winner_id,
    played:    m.played,
    log:       m.log,
    sets:      m.sets,
    createdAt: m.created_at,
    startedAt: m.scorer_started_at ?? null,
  }
}

// ── Point logs, on demand ────────────────────────────────────────────────────

/** match id → log for one tournament's matches that have a log. */
export async function fetchTournamentLogs(tournamentId) {
  const { data, error } = await supabase
    .from('matches')
    .select('id, log')
    .eq('tournament_id', tournamentId)
    .not('log', 'is', null)
  if (error) throw error
  return new Map((data || []).map(r => [r.id, r.log]))
}

const logCache = createLogCache(fetchTournamentLogs)

/**
 * The league from getLeagueById with every match's `log` filled in (only on
 * the given tournaments when tournamentIds is passed). Cached per league
 * object, so a refetched league fetches them again.
 * @returns {Promise<object>}
 */
export function loadLeagueLogs(league, tournamentIds = null) {
  return logCache.loadLeague(league, tournamentIds)
}

/** Same as loadLeagueLogs when the logs are already in memory, else null. */
export function peekLeagueLogs(league, tournamentIds = null) {
  return logCache.peekLeague(league, tournamentIds)
}

/** One tournament (from getLeagueById) with its match logs filled in. */
export function loadTournamentLogs(tournament) {
  return logCache.loadTournament(tournament)
}

export function peekTournamentLogs(tournament) {
  return logCache.peekTournament(tournament)
}

/**
 * Delete a league and all its nested data (cascades via FK constraints).
 * Only league admins or superAdmins should call this.
 */

/**
 * Leave a league as a member. 
 * This unlinks the user from their player profile, removes their role, and removes their permissions.
 * The player profile remains in the league to preserve match history.
 */
export async function leaveLeague(leagueId) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  // 1. Unlink the user from any player profile in this league
  await supabase
    .from('players')
    .update({ user_id: null })
    .eq('league_id', leagueId)
    .eq('user_id', user.id)

  // 2. Remove all permissions for this user in this league
  await supabase
    .from('league_member_permissions')
    .delete()
    .eq('league_id', leagueId)
    .eq('user_id', user.id)

  // 3. Remove all roles for this user in this league
  const { error } = await supabase
    .from('league_member_roles')
    .delete()
    .eq('league_id', leagueId)
    .eq('user_id', user.id)

  if (error) throw error
}

export async function deleteLeague(leagueId) {
  const { error } = await supabase
    .from('leagues')
    .delete()
    .eq('id', leagueId)
  if (error) throw error
}

/**
 * Persist the scoring level for a league.
 * level must be 1, 2, or 3; throws for any other value.
 * Passing null as level clears the override (inherits platform default = 3).
 */
export async function updateLeagueScoringConfig(leagueId, { level }) {
  if (![1, 2, 3].includes(level)) {
    throw new Error(`Invalid scoring level "${level}". Must be 1, 2, or 3.`)
  }
  const { data, error } = await supabase
    .from('leagues')
    .update({ scoring_config: { level } })
    .eq('id', leagueId)
    .select()
    .single()
  if (error) throw error
  return normalizeLeague(data)
}
