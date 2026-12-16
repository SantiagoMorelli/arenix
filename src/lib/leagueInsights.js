/**
 * leagueInsights — pure aggregations over a full league object (from
 * getLeagueById / useLeague) that power the Rankings engagement feed:
 * ELO timelines, streaks, champions wall, stat highlights, activity feed.
 *
 * No React, no Supabase. Everything is computed client-side from data the
 * league page already loads.
 */
import { simulateTournamentElo, adjustmentDeltas } from './elo.js'
import { computePlayerStats } from './tournamentStats.js'
import { describeTeam } from './teamDisplay.js'

const BASE_ELO = 1000

// ─── Shared helpers ───────────────────────────────────────────────────────────

function playerLabel(p) {
  return p?.displayName || p?.name || 'Unknown'
}

/** All matches of a tournament across groups, knockout, and free-play slots. */
function allTournamentMatches(tournament) {
  return [
    ...(tournament.groups || []).flatMap(g => g.matches || []),
    ...(tournament.knockout?.rounds || []).flatMap(r => r.matches || []),
    ...(tournament.matches || []),
  ]
}

function matchTimestamp(match, tournament) {
  const raw = match.createdAt || tournament.date
  const t = raw ? Date.parse(raw) : NaN
  return Number.isNaN(t) ? 0 : t
}

// ─── Player match index ───────────────────────────────────────────────────────

/**
 * Chronological per-player match list — the shared backbone for streaks,
 * the activity feed, and the player stats sheet.
 *
 * @returns {Map<playerId, Array<{ match, teamId, opponentTeamId, won,
 *           tournamentId, tournamentName, date, ts }>>} ascending by time
 */
export function buildPlayerMatchIndex(league) {
  const index = new Map()
  for (const p of league.players || []) index.set(p.id, [])

  for (const tournament of league.tournaments || []) {
    const teams = tournament.teams || []
    for (const match of allTournamentMatches(tournament)) {
      if (!match.played || !match.winner) continue
      const ts = matchTimestamp(match, tournament)
      for (const team of teams) {
        if (match.team1 !== team.id && match.team2 !== team.id) continue
        const opponentTeamId = match.team1 === team.id ? match.team2 : match.team1
        for (const pid of team.players || []) {
          index.get(pid)?.push({
            match,
            teamId:         team.id,
            opponentTeamId,
            won:            match.winner === team.id,
            tournamentId:   tournament.id,
            tournamentName: tournament.name,
            date:           match.createdAt || tournament.date,
            ts,
          })
        }
      }
    }
  }

  for (const list of index.values()) list.sort((a, b) => a.ts - b.ts)
  return index
}

// ─── ELO timelines ────────────────────────────────────────────────────────────

/**
 * Adapt one normalized tournament to the DB-row shapes simulateTournamentElo
 * expects, replaying the exact match ordering used by processTournamentElo
 * (group first by id, knockout by round order, rest by id).
 */
function adaptTournamentForElo(tournament, runningElos, names) {
  const rows = []

  for (const g of tournament.groups || []) {
    for (const m of g.matches || []) {
      rows.push({ ...toEloRow(m), source_type: 'group' })
    }
  }
  ;(tournament.knockout?.rounds || []).forEach((r, i) => {
    for (const m of r.matches || []) {
      rows.push({
        ...toEloRow(m),
        source_type: 'knockout',
        knockout_rounds: { sort_order: i, round_key: r.id },
      })
    }
  })
  for (const m of tournament.matches || []) {
    rows.push({ ...toEloRow(m), source_type: 'freeplay' })
  }

  // Same comparator as processTournamentElo in tournamentService.js
  rows.sort((a, b) => {
    if (a.source_type === 'group' && b.source_type !== 'group') return -1
    if (a.source_type !== 'group' && b.source_type === 'group') return 1
    if (a.source_type === 'knockout' && b.source_type === 'knockout') {
      const orderA = a.knockout_rounds?.sort_order ?? 999
      const orderB = b.knockout_rounds?.sort_order ?? 999
      return orderA - orderB
    }
    return String(a.id).localeCompare(String(b.id))
  })

  const teamPlayers = (tournament.teams || []).flatMap(t =>
    (t.players || []).map(pid => ({ team_id: t.id, player_id: pid }))
  )

  const players = {}
  for (const tp of teamPlayers) {
    if (!players[tp.player_id]) {
      players[tp.player_id] = {
        elo:         runningElos[tp.player_id] ?? BASE_ELO,
        displayName: names[tp.player_id] || 'Unknown',
      }
    }
  }

  return { matches: rows, teamPlayers, players }
}

function toEloRow(m) {
  return {
    id:        m.id,
    team1_id:  m.team1,
    team2_id:  m.team2,
    winner_id: m.winner,
    played:    m.played,
  }
}

/**
 * Reconstruct per-player ELO trajectories by replaying every elo_processed
 * tournament from the 1000 baseline (no snapshots exist in the DB — the
 * server only persists the final players.elo). Each curve is then anchored
 * so its endpoint equals the player's real current elo; the constant offset
 * absorbs manual edits and pre-existing ratings.
 *
 * @returns {{
 *   snapshots: Array<{ tournamentId, name, date }>,
 *   byPlayer:  Map<playerId, Array<{ tournamentId: string|null, elo: number }>>,
 *   ranks:     Array<Map<playerId, number>>,
 *   history:   Map<playerId, Array<{ tournamentId, name, date, played: boolean,
 *                adjustment: number, adjustmentKind: 'absent'|'attendance'|null,
 *                matches: number }>>,
 * }}
 */
export function computeEloTimelines(league) {
  const players   = league.players || []
  const processed = (league.tournaments || []).filter(t => t.elo_processed)

  const names   = {}
  const running = {}
  for (const p of players) {
    names[p.id]   = playerLabel(p)
    running[p.id] = BASE_ELO
  }

  const snapshots = []
  const byPlayer  = new Map(players.map(p => [p.id, [{ tournamentId: null, elo: BASE_ELO }]]))
  const history   = new Map(players.map(p => [p.id, []]))
  const matchLog  = []

  for (const tournament of processed) {
    // Attendance adjustment stored at close, applied before the matches
    const adjustments = tournament.elo_adjustments || null
    const deltas = adjustmentDeltas(adjustments)
    const absentIds = new Set((adjustments?.absent || []).map(r => r.playerId))
    for (const [pid, delta] of deltas) {
      if (pid in running) running[pid] += delta
    }
    const beforeMatches = { ...running }

    const { matches, teamPlayers, players: simPlayers } =
      adaptTournamentForElo(tournament, running, names)
    const { finalRatings, matchLog: tMatchLog } = simulateTournamentElo(matches, teamPlayers, simPlayers)
    for (const row of tMatchLog || []) {
      matchLog.push({ ...row, tournamentId: tournament.id, tournamentName: tournament.name })
    }
    for (const [pid, elo] of Object.entries(finalRatings)) {
      if (pid in running) running[pid] = elo
    }
    snapshots.push({ tournamentId: tournament.id, name: tournament.name, date: tournament.date })

    const playedIds = new Set(teamPlayers.map(tp => tp.player_id))
    for (const p of players) {
      const played     = playedIds.has(p.id)
      const adjustment = deltas.get(p.id) || 0
      if (!played && !adjustment) continue
      history.get(p.id).push({
        tournamentId:   tournament.id,
        name:           tournament.name,
        date:           tournament.date,
        played,
        adjustment,
        adjustmentKind: adjustment ? (absentIds.has(p.id) ? 'absent' : 'attendance') : null,
        matches:        played ? running[p.id] - beforeMatches[p.id] : 0,
      })
    }
    for (const p of players) {
      byPlayer.get(p.id).push({ tournamentId: tournament.id, elo: running[p.id] })
    }
  }

  // Anchor each curve to the player's real current elo
  for (const p of players) {
    const curve  = byPlayer.get(p.id)
    const offset = (p.elo ?? BASE_ELO) - curve[curve.length - 1].elo
    if (offset !== 0) {
      byPlayer.set(p.id, curve.map(pt => ({ ...pt, elo: pt.elo + offset })))
    }
  }

  // Rank every league player at each snapshot (post-anchoring)
  const ranks = snapshots.map((_, i) => {
    const sorted = [...players].sort(
      (a, b) => byPlayer.get(b.id)[i + 1].elo - byPlayer.get(a.id)[i + 1].elo
    )
    return new Map(sorted.map((p, rank) => [p.id, rank + 1]))
  })

  return { snapshots, byPlayer, ranks, history, matchLog }
}

/**
 * Rank movement between the two most recent ELO snapshots.
 * @returns {{ now: number, prev: number, delta: number } | null}
 *   delta > 0 means the player moved up.
 */
export function computeRankMovement(timelines, playerId) {
  const { ranks } = timelines
  if (ranks.length < 2) return null
  const now  = ranks[ranks.length - 1].get(playerId)
  const prev = ranks[ranks.length - 2].get(playerId)
  if (now == null || prev == null) return null
  return { now, prev, delta: prev - now }
}

// ─── Streaks ──────────────────────────────────────────────────────────────────

/**
 * Win/loss aggregates per player from the chronological match index.
 * `current` is the active win streak (0 if the last match was a loss);
 * `last5` lists the most recent results, oldest first.
 *
 * @returns {Map<playerId, { wins, losses, winPct, current, best, last5 }>}
 */
export function computeStreaks(matchIndex) {
  const out = new Map()
  for (const [pid, entries] of matchIndex) {
    let wins = 0
    let losses = 0
    let current = 0
    let best = 0
    for (const e of entries) {
      if (e.won) {
        wins++
        current++
        if (current > best) best = current
      } else {
        losses++
        current = 0
      }
    }
    const total = wins + losses
    out.set(pid, {
      wins,
      losses,
      winPct:  total > 0 ? wins / total : 0,
      current,
      best,
      last5:   entries.slice(-5).map(e => (e.won ? 'W' : 'L')),
    })
  }
  return out
}

// ─── Podiums / champions ──────────────────────────────────────────────────────

/**
 * Resolve the 1st/2nd/3rd team ids of a completed tournament: knockout final
 * and third-place results first, then winnerTeamId, then points/wins fallback.
 * A knockout with semis or more and no played 3rd-place match has no 3rd.
 * @returns {{ firstTeamId, secondTeamId, thirdTeamId } | null}
 */
export function getPodiumTeams(t) {
  if (t.status !== 'completed') return null

  let firstTeamId = null
  let secondTeamId = null
  let thirdTeamId = null
  const teams = t.teams || []

  // 1. Try Knockout final and third place matches
  const ko = t.knockout?.rounds
  // With semis or more, 3rd place comes only from a played 3rd-place match:
  // the teams that lost earlier rounds or never qualified must not fill it
  // from the group table. A round robin with only a final keeps the table.
  const thirdFromKnockoutOnly = !!ko && ko.some(r => r.id !== 'final' && r.id !== 'third_place')
  if (ko) {
    const finalRound = ko.find(r => r.id === 'final')
    if (finalRound?.matches?.length) {
      const match = finalRound.matches[0]
      if (match.played && match.winner) {
        firstTeamId = match.winner
        secondTeamId = match.winner === match.team1 ? match.team2 : match.team1
      }
    }
    const thirdRound = ko.find(r => r.id === 'third_place')
    if (thirdRound?.matches?.length) {
      const match = thirdRound.matches[0]
      if (match.played && match.winner) {
        thirdTeamId = match.winner
      }
    }
  }

  // 2. Fallback to winnerTeamId if not found from KO
  if (!firstTeamId && t.winnerTeamId) {
    firstTeamId = t.winnerTeamId
  }

  // 3. Fallback to points/wins if not fully decided by KO
  if (!firstTeamId && teams.length > 0) {
    const sorted = [...teams].sort((a, b) => {
      if ((b.points || 0) !== (a.points || 0)) return (b.points || 0) - (a.points || 0)
      return (b.wins || 0) - (a.wins || 0)
    })
    firstTeamId = sorted[0]?.id
    secondTeamId = sorted[1]?.id
    thirdTeamId = sorted[2]?.id
  } else if (firstTeamId && (!secondTeamId || !thirdTeamId) && teams.length > 1) {
    const remaining = teams.filter(tm => tm.id !== firstTeamId && tm.id !== secondTeamId).sort((a, b) => {
      if ((b.points || 0) !== (a.points || 0)) return (b.points || 0) - (a.points || 0)
      return (b.wins || 0) - (a.wins || 0)
    })
    // `remaining` already leaves out a runner-up from the final, so the best
    // team left is 3rd; only when the runner-up comes from the table too does
    // 3rd move down one.
    const secondFromTable = !secondTeamId
    if (secondFromTable) secondTeamId = remaining[0]?.id
    if (!thirdTeamId && !thirdFromKnockoutOnly) {
      thirdTeamId = remaining[secondFromTable ? 1 : 0]?.id ?? null
    }
  }

  if (!firstTeamId && !secondTeamId && !thirdTeamId) return null
  return { firstTeamId, secondTeamId, thirdTeamId }
}

/**
 * Human-readable podium of a completed tournament (used by tournament cards).
 * @returns {{ first, second, third } | null} — one-line team strings (lib/teamDisplay)
 */
export function getTournamentPodium(t, leaguePlayers = []) {
  const podium = getPodiumTeams(t)
  if (!podium) return null
  const teams = t.teams || []

  const formatTeam = (teamId) => {
    if (!teamId) return null
    const team = teams.find(tm => tm.id === teamId)
    if (!team) return null
    // Same one-line form as everywhere: "7 · Ade & Jackito", or
    // "Team 7 · Ade, Jackito, Mati" for a bigger team.
    return describeTeam(team, leaguePlayers).full
  }

  const result = {
    first:  formatTeam(podium.firstTeamId),
    second: formatTeam(podium.secondTeamId),
    third:  formatTeam(podium.thirdTeamId),
  }

  if (!result.first && !result.second && !result.third) return null
  return result
}

/**
 * Champions wall: reigning champion (most recent completed tournament with a
 * winner) plus per-player title and podium counts across the league history.
 *
 * @returns {{
 *   reigning: { tournamentId, tournamentName, date, teamName, playerIds, playerNames } | null,
 *   titles:   Array<{ playerId, name, titles, podiums }>,  // titles desc
 * }}
 */
export function computeChampions(league) {
  const players   = league.players || []
  const completed = (league.tournaments || []).filter(t => t.status === 'completed')

  const counts = new Map() // pid → { titles, podiums }
  let reigning = null

  for (const tournament of completed) {
    const podium = getPodiumTeams(tournament)
    if (!podium) continue
    const teams = tournament.teams || []

    const teamPlayers = (teamId) =>
      teams.find(tm => tm.id === teamId)?.players || []

    for (const [slot, teamId] of [
      ['first', podium.firstTeamId],
      ['second', podium.secondTeamId],
      ['third', podium.thirdTeamId],
    ]) {
      if (!teamId) continue
      for (const pid of teamPlayers(teamId)) {
        const c = counts.get(pid) || { titles: 0, podiums: 0 }
        c.podiums++
        if (slot === 'first') c.titles++
        counts.set(pid, c)
      }
    }

    // completed tournaments come in chronological order — keep the latest
    if (podium.firstTeamId) {
      const team = teams.find(tm => tm.id === podium.firstTeamId)
      const playerIds = team?.players || []
      reigning = {
        tournamentId:   tournament.id,
        tournamentName: tournament.name,
        date:           tournament.date,
        teamName:       team?.name || 'Unknown',
        playerIds,
        playerNames:    playerIds
          .map(pid => playerLabel(players.find(p => p.id === pid)))
          .join(', '),
      }
    }
  }

  const titles = players
    .map(p => ({ playerId: p.id, name: playerLabel(p), ...(counts.get(p.id) || { titles: 0, podiums: 0 }) }))
    .filter(r => r.titles > 0)
    .sort((a, b) => b.titles - a.titles || b.podiums - a.podiums)

  return { reigning, titles }
}

// ─── Stat highlights ──────────────────────────────────────────────────────────

/** Total points scored minus conceded for one match-index entry. */
function entryPointDiff(e) {
  const { match, teamId } = e
  const isTeam1 = match.team1 === teamId
  if (Array.isArray(match.sets) && match.sets.length > 0) {
    let pf = 0
    let pa = 0
    for (const s of match.sets) {
      pf += isTeam1 ? (s.s1 || 0) : (s.s2 || 0)
      pa += isTeam1 ? (s.s2 || 0) : (s.s1 || 0)
    }
    return pf - pa
  }
  const pf = isTeam1 ? (match.score1 || 0) : (match.score2 || 0)
  const pa = isTeam1 ? (match.score2 || 0) : (match.score1 || 0)
  return pf - pa
}

/**
 * Headline stat tiles for the horizontal highlights strip. Tiles whose
 * conditions aren't met are omitted — the result may be empty. A record held
 * by several players (the usual case: teammates share every match-derived
 * stat) names them all, as "Ana & Luis" or "Ana +2"; `playerId` is the first
 * holder, so tapping the tile opens their card.
 *
 * @returns {Array<{ id, label, playerId, playerName, primary, secondary }>}
 */
export function computeStatHighlights(league, { timelines, streaks, champions, pointDiffs, minMatches = 5 }) {
  const players = league.players || []
  const byId    = new Map(players.map(p => [p.id, p]))
  const tiles   = []

  // Every item sharing the maximum score. Records are usually held by two
  // players at once: teammates play the exact same matches, so their wins,
  // win %, streaks and point diff are identical by construction.
  const topTied = (iterable, score) => {
    let top = []
    let topScore = -Infinity
    for (const item of iterable) {
      const s = score(item)
      if (s > topScore) { topScore = s; top = [item] }
      else if (s === topScore) top.push(item)
    }
    return top
  }

  // "Ana" · "Ana & Luis" · "Ana +2" — names every holder without overflowing
  // the 124px tile.
  const tiedLabel = (labels) => {
    if (labels.length === 2) return `${labels[0]} & ${labels[1]}`
    if (labels.length > 2)   return `${labels[0]} +${labels.length - 1}`
    return labels[0] || 'Unknown'
  }

  // On fire — longest active win streak (min 2)
  const fire = topTied(streaks.entries(), ([, s]) => s.current)
  if (fire.length > 0 && fire[0][1].current >= 2) {
    tiles.push({
      id:         'onFire',
      label:      'On fire',
      playerId:   fire[0][0],
      playerName: tiedLabel(fire.map(([pid]) => playerLabel(byId.get(pid)))),
      primary:    `${fire[0][1].current}`,
      secondary:  'win streak',
    })
  }

  // Best win % — players with enough matches
  const eligible = [...streaks.entries()].filter(([, s]) => s.wins + s.losses >= minMatches)
  const sharp = topTied(eligible, ([, s]) => s.winPct)
  if (sharp.length > 0 && sharp[0][1].winPct > 0) {
    tiles.push({
      id:         'bestWinPct',
      label:      'Best win %',
      playerId:   sharp[0][0],
      playerName: tiedLabel(sharp.map(([pid]) => playerLabel(byId.get(pid)))),
      primary:    `${Math.round(sharp[0][1].winPct * 100)}%`,
      secondary:  `${sharp[0][1].wins}W - ${sharp[0][1].losses}L`,
    })
  }

  // Most improved — biggest ELO gain over the last processed tournament
  if (timelines.snapshots.length >= 2) {
    const deltas = players.map(p => {
      const curve = timelines.byPlayer.get(p.id)
      return { p, delta: curve[curve.length - 1].elo - curve[curve.length - 2].elo }
    })
    const climbers = topTied(deltas, d => d.delta)
    if (climbers.length > 0 && climbers[0].delta > 0) {
      tiles.push({
        id:         'mostImproved',
        label:      'Climbing',
        playerId:   climbers[0].p.id,
        playerName: tiedLabel(climbers.map(c => playerLabel(c.p))),
        primary:    `+${climbers[0].delta}`,
        secondary:  'ELO last event',
      })
    }
  }

  // Point machine — best cumulative point differential
  const topDiff = topTied(
    [...pointDiffs].filter(([, diff]) => diff > 0),
    ([, diff]) => diff
  )
  if (topDiff.length > 0) {
    tiles.push({
      id:         'pointDiff',
      label:      'Point machine',
      playerId:   topDiff[0][0],
      playerName: tiedLabel(topDiff.map(([pid]) => playerLabel(byId.get(pid)))),
      primary:    `+${topDiff[0][1]}`,
      secondary:  'point diff',
    })
  }

  // Most titles — top of the champions wall
  const champ  = champions.titles[0]
  const champs = champions.titles.filter(t => t.titles === champ?.titles)
  if (champ && champ.titles >= 1) {
    tiles.push({
      id:         'mostTitles',
      label:      'Most titles',
      playerId:   champ.playerId,
      playerName: tiedLabel(champs.map(t => t.name)),
      primary:    `${champ.titles}`,
      secondary:  champ.titles === 1 ? 'tournament won' : 'tournaments won',
    })
  }

  // Hot hand — top scorer of the tournament currently live (min 3 points)
  const live = (league.tournaments || []).filter(
    t => t.status !== 'completed' && ['group', 'knockout', 'freeplay'].includes(t.phase)
  )
  if (live.length > 0) {
    const liveStats = computePlayerStats(live.flatMap(allTournamentMatches))
    const hot = topTied(
      Object.entries(liveStats).filter(([pid]) => byId.has(pid)),
      ([, s]) => s.points
    )
    if (hot.length > 0 && hot[0][1].points >= 3) {
      tiles.unshift({
        id:         'hotHand',
        label:      'Hot hand',
        playerId:   hot[0][0],
        playerName: tiedLabel(hot.map(([pid]) => playerLabel(byId.get(pid)))),
        primary:    `${hot[0][1].points}`,
        secondary:  'pts in live event',
      })
    }
  }

  return tiles
}

/**
 * Cumulative point differential per player from the match index.
 * @returns {Map<playerId, number>}
 */
export function computePointDiffs(matchIndex) {
  const out = new Map()
  for (const [pid, entries] of matchIndex) {
    out.set(pid, entries.reduce((sum, e) => sum + entryPointDiff(e), 0))
  }
  return out
}

// ─── League leaders ───────────────────────────────────────────────────────────

/**
 * League-wide per-player action stats aggregated from every tournament's
 * point logs — completed AND live tournaments alike (only played matches
 * carry a log, so in-progress events contribute what's been played so far).
 *
 * Matches scored without player attribution (scoring level 1) simply have no
 * log entries and drop out; categories with no data render nothing upstream.
 *
 * @returns {{ [playerId]: { points, aces, spikes, blocks, tips, errors,
 *             serves, serveWins, serveWinPct, net } }}
 */
export function computeLeagueLeaderStats(league) {
  const allMatches = (league.tournaments || []).flatMap(allTournamentMatches)
  return computePlayerStats(allMatches)
}

// ─── League records ───────────────────────────────────────────────────────────

/**
 * All-time league records across every tournament (completed and live):
 * biggest blowout, closest match, longest win streak, and the most points
 * scored by one player in a single match.
 *
 * @returns {{
 *   biggestBlowout: { tournamentId, tournamentName, winnerLabel, loserLabel, winnerScore, loserScore, diff } | null,
 *   closestMatch:   { tournamentId, tournamentName, team1Label, team2Label, score1, score2, diff } | null,
 *   bestStreak:     { playerId, name, streak } | null,
 *   bestSingleMatch:{ playerId, name, points, tournamentId, tournamentName } | null,
 * }}
 */
export function computeLeagueRecords(league, streaks) {
  const players = league.players || []
  const nameOf = (pid) => playerLabel(players.find(p => p.id === pid))

  let biggestBlowout = null
  let closestMatch = null
  let bestSingleMatch = null

  for (const tournament of league.tournaments || []) {
    const teams = tournament.teams || []
    const teamLabel = (teamId) => {
      const team = teams.find(tm => tm.id === teamId)
      const names = (team?.players || []).map(nameOf).join(' & ')
      return names || team?.name || 'Unknown'
    }

    for (const match of allTournamentMatches(tournament)) {
      if (!match.played || !match.winner) continue
      const diff = Math.abs((match.score1 || 0) - (match.score2 || 0))
      const winnerIs1 = match.winner === match.team1

      if (!biggestBlowout || diff > biggestBlowout.diff) {
        biggestBlowout = {
          tournamentId:   tournament.id,
          tournamentName: tournament.name,
          winnerLabel:    teamLabel(match.winner),
          loserLabel:     teamLabel(winnerIs1 ? match.team2 : match.team1),
          winnerScore:    winnerIs1 ? match.score1 : match.score2,
          loserScore:     winnerIs1 ? match.score2 : match.score1,
          diff,
        }
      }
      if (!closestMatch || diff < closestMatch.diff) {
        closestMatch = {
          tournamentId:   tournament.id,
          tournamentName: tournament.name,
          team1Label:     teamLabel(match.team1),
          team2Label:     teamLabel(match.team2),
          score1:         match.score1,
          score2:         match.score2,
          diff,
        }
      }

      // Most points by one player in a single match (needs a point log)
      if (match.log?.length) {
        const perPlayer = {}
        for (const entry of match.log) {
          if (entry.scoringPlayerId) {
            perPlayer[entry.scoringPlayerId] = (perPlayer[entry.scoringPlayerId] || 0) + 1
          }
        }
        for (const [pid, points] of Object.entries(perPlayer)) {
          if (!bestSingleMatch || points > bestSingleMatch.points) {
            bestSingleMatch = {
              playerId:       pid,
              name:           nameOf(pid),
              points,
              tournamentId:   tournament.id,
              tournamentName: tournament.name,
            }
          }
        }
      }
    }
  }

  // Longest win streak ever (min 2 so a single win doesn't read as a streak)
  let bestStreak = null
  for (const [pid, s] of streaks) {
    if (s.best >= 2 && (!bestStreak || s.best > bestStreak.streak)) {
      bestStreak = { playerId: pid, name: nameOf(pid), streak: s.best }
    }
  }

  if (!biggestBlowout && !closestMatch && !bestStreak && !bestSingleMatch) return null
  return { biggestBlowout, closestMatch, bestStreak, bestSingleMatch }
}

// ─── Activity feed ────────────────────────────────────────────────────────────

/**
 * Most recent played matches across all tournaments, newest first.
 *
 * @returns {Array<{ matchId, tournamentId, tournamentName, date, ts,
 *   team1: { name, playerNames }, team2: { name, playerNames },
 *   score1, score2, sets, winnerSide: 1|2 }>}
 */
export function buildActivityFeed(league, limit = 12) {
  const players = league.players || []
  const nameOf = (pid) => playerLabel(players.find(p => p.id === pid))

  const items = []
  for (const tournament of league.tournaments || []) {
    const teams = tournament.teams || []
    const teamInfo = (teamId) => {
      const team = teams.find(tm => tm.id === teamId)
      return {
        name:        team?.name || 'Unknown',
        playerNames: (team?.players || []).map(nameOf).join(', '),
      }
    }
    for (const match of allTournamentMatches(tournament)) {
      if (!match.played || !match.winner) continue
      items.push({
        matchId:        match.id,
        tournamentId:   tournament.id,
        tournamentName: tournament.name,
        date:           match.createdAt || tournament.date,
        ts:             matchTimestamp(match, tournament),
        team1:          teamInfo(match.team1),
        team2:          teamInfo(match.team2),
        score1:         match.score1,
        score2:         match.score2,
        sets:           Array.isArray(match.sets) ? match.sets : null,
        winnerSide:     match.winner === match.team1 ? 1 : 2,
      })
    }
  }

  items.sort((a, b) => b.ts - a.ts)
  return items.slice(0, limit)
}

// ─── Upsets ───────────────────────────────────────────────────────────────────

/**
 * Matches the team with the lower ELO won, biggest surprise first (lowest
 * chance the winner had before the match, from the ELO replay).
 *
 * @returns {Array<{ tournamentId, tournamentName, matchId, winnerLabel,
 *           loserLabel, winnerChance, winnerAvg, loserAvg }>}
 */
export function computeUpsets(league, timelines, limit = 3) {
  const players = league.players || []
  const byId = new Map((league.tournaments || []).map(t => [t.id, t]))
  const out = []
  for (const row of timelines.matchLog || []) {
    if (!row.winnerId || (row.winnerId !== row.team1Id && row.winnerId !== row.team2Id)) continue
    const winnerIs1 = row.winnerId === row.team1Id
    const winnerChance = winnerIs1 ? row.team1Expected : row.team2Expected
    if (winnerChance >= 0.45) continue
    const teams = byId.get(row.tournamentId)?.teams || []
    const team = (id) => teams.find(t => t.id === id)
    out.push({
      tournamentId:   row.tournamentId,
      tournamentName: row.tournamentName,
      matchId:        row.matchId,
      winnerLabel:    describeTeam(team(row.winnerId), players).text,
      loserLabel:     describeTeam(team(winnerIs1 ? row.team2Id : row.team1Id), players).text,
      winnerChance,
      winnerAvg:      Math.round(winnerIs1 ? row.team1Avg : row.team2Avg),
      loserAvg:       Math.round(winnerIs1 ? row.team2Avg : row.team1Avg),
    })
  }
  out.sort((a, b) => a.winnerChance - b.winnerChance)
  return out.slice(0, limit)
}

// ─── Head to head ─────────────────────────────────────────────────────────────

/**
 * Player-vs-player rivalries: every pair of league players who met on
 * opposite sides of the net, with how often and who leads. Teams change every
 * tournament, so rivalries are between players, not teams. Most-played first,
 * then the closest record.
 *
 * @returns {Array<{ aId, bId, aName, bName, played, aWins, bWins,
 *           tournaments: number }>}
 */
export function computeRivalries(league, matchIndex, { minPlayed = 2, limit = Infinity } = {}) {
  const players = league.players || []
  const nameOf = (pid) => playerLabel(players.find(p => p.id === pid))
  const teamsByMatch = new Map() // matchId → { [teamId]: playerIds[] , winner }
  for (const [pid, entries] of matchIndex) {
    for (const e of entries) {
      let rec = teamsByMatch.get(e.match.id)
      if (!rec) {
        rec = { sides: new Map(), winner: e.match.winner, tournamentId: e.tournamentId }
        teamsByMatch.set(e.match.id, rec)
      }
      if (!rec.sides.has(e.teamId)) rec.sides.set(e.teamId, [])
      rec.sides.get(e.teamId).push(pid)
    }
  }

  const pairs = new Map()
  for (const rec of teamsByMatch.values()) {
    const sides = [...rec.sides.entries()]
    if (sides.length !== 2) continue
    const [[t1, p1s], [t2, p2s]] = sides
    for (const a of p1s) {
      for (const b of p2s) {
        const [x, y, xTeam] = a < b ? [a, b, t1] : [b, a, t2]
        const key = `${x}|${y}`
        const pr = pairs.get(key) || { aId: x, bId: y, played: 0, aWins: 0, bWins: 0, tSet: new Set() }
        pr.played++
        if (rec.winner === xTeam) pr.aWins++
        else pr.bWins++
        pr.tSet.add(rec.tournamentId)
        pairs.set(key, pr)
      }
    }
  }

  return [...pairs.values()]
    .filter(p => p.played >= minPlayed)
    .map(({ tSet, ...p }) => {
      // Leader first, so the line reads "Ana leads Luis 3–0"
      const flip = p.bWins > p.aWins
      return {
        aId:   flip ? p.bId : p.aId,
        bId:   flip ? p.aId : p.bId,
        aName: nameOf(flip ? p.bId : p.aId),
        bName: nameOf(flip ? p.aId : p.bId),
        played: p.played,
        aWins: flip ? p.bWins : p.aWins,
        bWins: flip ? p.aWins : p.bWins,
        tournaments: tSet.size,
      }
    })
    .sort((a, b) =>
      b.played - a.played ||
      b.tournaments - a.tournaments ||
      Math.abs(a.aWins - a.bWins) - Math.abs(b.aWins - b.bWins)
    )
    .slice(0, limit)
}

// ─── One-shot aggregate ───────────────────────────────────────────────────────

/**
 * Compute everything the Rankings feed needs in one pass, so the tab can hold
 * a single useMemo over the league object.
 */
export function computeLeagueInsights(league) {
  const matchIndex  = buildPlayerMatchIndex(league)
  const timelines   = computeEloTimelines(league)
  const streaks     = computeStreaks(matchIndex)
  const champions   = computeChampions(league)
  const pointDiffs  = computePointDiffs(matchIndex)
  const highlights  = computeStatHighlights(league, { timelines, streaks, champions, pointDiffs })
  const leaderStats = computeLeagueLeaderStats(league)
  const records     = computeLeagueRecords(league, streaks)
  const upsets      = computeUpsets(league, timelines)
  const rivalries   = computeRivalries(league, matchIndex)

  return {
    matchIndex,
    timelines,
    streaks,
    champions,
    highlights,
    leaderStats,
    records,
    upsets,
    rivalries,
    feed: buildActivityFeed(league),
  }
}
