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
    const { finalRatings } = simulateTournamentElo(matches, teamPlayers, simPlayers)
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

  return { snapshots, byPlayer, ranks, history }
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
 *   reigning: { teamId, tournamentId, tournamentName, date, teamName, playerIds, playerNames } | null,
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
        teamId:         podium.firstTeamId,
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
 * Players of the most recent tournament with at least one played match
 * (tournaments are in creation order). Empty when nothing has been played.
 * @returns {Set<playerId>}
 */
export function latestEventPlayers(league) {
  const tournaments = league.tournaments || []
  for (let i = tournaments.length - 1; i >= 0; i--) {
    const t = tournaments[i]
    const playedTeamIds = new Set()
    for (const m of allTournamentMatches(t)) {
      if (!m.played) continue
      playedTeamIds.add(m.team1)
      playedTeamIds.add(m.team2)
    }
    if (!playedTeamIds.size) continue
    return new Set(
      (t.teams || []).filter(tm => playedTeamIds.has(tm.id)).flatMap(tm => tm.players || [])
    )
  }
  return new Set()
}

/**
 * The latest completed tournament with a played match (tournaments are in
 * creation order), or null.
 */
function latestCompletedEvent(league) {
  const tournaments = league.tournaments || []
  for (let i = tournaments.length - 1; i >= 0; i--) {
    const t = tournaments[i]
    if (t.status === 'completed' && allTournamentMatches(t).some(m => m.played)) return t
  }
  return null
}

/**
 * Highlights: what happened lately, never all-time tables (those live in
 * Leaders and Records). Tiles whose conditions aren't met are omitted, so the
 * result may be empty. In order:
 *   hotHand       top scorer of the tournament being played now (live only)
 *   lastChampions the team that won the latest completed tournament (hidden
 *                 while one is live: the league shows the live one instead)
 *   lastMvp       best net points (points − errors) of that tournament
 *   bestDebut     most wins among players whose first event was that one
 *   climbing      biggest ELO gain at the last event
 *   onFire        longest active win streak among the latest event's players
 * A tile held by several players (teammates share every match-derived stat)
 * names them all, as "Ana & Luis" or "Ana +2"; `playerId` is the first
 * holder, so tapping it opens their card. `tournamentId` is set on tiles that
 * open a tournament instead.
 *
 * @returns {Array<{ id, label, playerId?, tournamentId?, playerName,
 *                   primary?, unit?, note? }>}
 */
export function computeStatHighlights(league, { timelines, streaks, champions, matchIndex }) {
  const players = league.players || []
  const byId    = new Map(players.map(p => [p.id, p]))
  const tiles   = []

  // Every item sharing the maximum score.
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

  // "Ana" · "Ana & Luis" · "Ana +2"
  const tiedLabel = (labels) => {
    if (labels.length === 2) return `${labels[0]} & ${labels[1]}`
    if (labels.length > 2)   return `${labels[0]} +${labels.length - 1}`
    return labels[0] || 'Unknown'
  }
  const nameOf = pid => playerLabel(byId.get(pid))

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
      tiles.push({
        id:         'hotHand',
        label:      'Hot hand',
        playerId:   hot[0][0],
        playerName: tiedLabel(hot.map(([pid]) => nameOf(pid))),
        primary:    `${hot[0][1].points}`,
        unit:       'pts',
        note:       live.length === 1 ? live[0].name : 'Live now',
      })
    }
  }

  const last = latestCompletedEvent(league)

  // Last champions — opens the tournament
  const reigning = champions.reigning
  if (reigning && last && reigning.tournamentId === last.id && live.length === 0) {
    const team = (last.teams || []).find(tm => tm.id === reigning.teamId)
    tiles.push({
      id:           'lastChampions',
      label:        'Last champions',
      tournamentId: last.id,
      playerName:   team ? describeTeam(team, players).title : reigning.playerNames,
      note:         last.name,
    })
  }

  if (last) {
    // MVP of the last event — best net points, needs the point logs
    const stats = computePlayerStats(allTournamentMatches(last))
    const mvp = topTied(
      Object.entries(stats).filter(([pid, st]) => byId.has(pid) && st.net > 0),
      ([, st]) => st.net
    )
    if (mvp.length > 0) {
      tiles.push({
        id:         'lastMvp',
        label:      'Last event MVP',
        playerId:   mvp[0][0],
        playerName: tiedLabel(mvp.map(([pid]) => nameOf(pid))),
        primary:    `+${mvp[0][1].net}`,
        unit:       'net pts',
        note:       last.name,
      })
    }

    // Best debut — players whose first played event was the last one
    const debuts = []
    for (const [pid, entries] of matchIndex) {
      if (!entries.length || entries[0].tournamentId !== last.id) continue
      const wins = entries.filter(e => e.tournamentId === last.id && e.won).length
      debuts.push({ pid, wins, net: stats[pid]?.net ?? 0 })
    }
    const rookies = topTied(
      debuts.filter(d => d.wins > 0),
      d => d.wins * 1000 + d.net
    )
    if (rookies.length > 0) {
      tiles.push({
        id:         'bestDebut',
        label:      'Best debut',
        playerId:   rookies[0].pid,
        playerName: tiedLabel(rookies.map(d => nameOf(d.pid))),
        primary:    `${rookies[0].wins}`,
        unit:       rookies[0].wins === 1 ? 'win' : 'wins',
        note:       last.name,
      })
    }
  }

  // Climbing — biggest ELO gain over the last processed tournament
  if (timelines.snapshots.length >= 2) {
    const deltas = players.map(p => {
      const curve = timelines.byPlayer.get(p.id)
      return { p, delta: curve[curve.length - 1].elo - curve[curve.length - 2].elo }
    })
    const climbers = topTied(deltas, d => d.delta)
    if (climbers.length > 0 && climbers[0].delta > 0) {
      tiles.push({
        id:         'climbing',
        label:      'Climbing',
        playerId:   climbers[0].p.id,
        playerName: tiedLabel(climbers.map(c => playerLabel(c.p))),
        primary:    `+${climbers[0].delta}`,
        unit:       'elo',
        note:       timelines.snapshots[timelines.snapshots.length - 1].name,
      })
    }
  }

  // On fire — longest active win streak (min 2), among the players of the
  // latest event. A streak from months ago doesn't count once the player
  // stopped coming: missing an event ends it.
  const latestPlayers = latestEventPlayers(league)
  const fire = topTied(
    [...streaks.entries()].filter(([pid]) => latestPlayers.has(pid)),
    ([, st]) => st.current
  )
  if (fire.length > 0 && fire[0][1].current >= 2) {
    tiles.push({
      id:         'onFire',
      label:      'On fire',
      playerId:   fire[0][0],
      playerName: tiedLabel(fire.map(([pid]) => nameOf(pid))),
      primary:    `${fire[0][1].current}`,
      unit:       'in a row',
    })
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
 *   biggestBlowout: { matchId, tournamentId, tournamentName, winnerLabel, loserLabel, winnerScore, loserScore, diff } | null,
 *   closestMatch:   { matchId, tournamentId, tournamentName, winnerLabel, loserLabel, winnerScore, loserScore,
 *                     team1Label, team2Label, score1, score2, diff } | null,
 *   bestStreak:     { playerId, name, streak } | null,
 *   bestSingleMatch:{ matchId, playerId, name, points, opponentLabel, tournamentId, tournamentName } | null,
 * }}
 *
 * Team labels follow describeTeam: players' names, never the draw number
 * ("Ana & Luis", "Ana, Luis +1").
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
      return team ? describeTeam(team, players).title : 'Unknown'
    }

    for (const match of allTournamentMatches(tournament)) {
      if (!match.played || !match.winner) continue
      const diff = Math.abs((match.score1 || 0) - (match.score2 || 0))
      const winnerIs1 = match.winner === match.team1

      const loserId = winnerIs1 ? match.team2 : match.team1
      if (!biggestBlowout || diff > biggestBlowout.diff) {
        biggestBlowout = {
          matchId:        match.id,
          tournamentId:   tournament.id,
          tournamentName: tournament.name,
          winnerLabel:    teamLabel(match.winner),
          loserLabel:     teamLabel(loserId),
          winnerScore:    winnerIs1 ? match.score1 : match.score2,
          loserScore:     winnerIs1 ? match.score2 : match.score1,
          diff,
        }
      }
      if (!closestMatch || diff < closestMatch.diff) {
        closestMatch = {
          matchId:        match.id,
          tournamentId:   tournament.id,
          tournamentName: tournament.name,
          winnerLabel:    teamLabel(match.winner),
          loserLabel:     teamLabel(loserId),
          winnerScore:    winnerIs1 ? match.score1 : match.score2,
          loserScore:     winnerIs1 ? match.score2 : match.score1,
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
            const onTeam1 = teams.find(tm => tm.id === match.team1)?.players?.includes(pid)
            bestSingleMatch = {
              matchId:        match.id,
              playerId:       pid,
              name:           nameOf(pid),
              points,
              opponentLabel:  teamLabel(onTeam1 ? match.team2 : match.team1),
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
  const highlights  = computeStatHighlights(league, { timelines, streaks, champions, matchIndex })
  const leaderStats = computeLeagueLeaderStats(league)
  const records     = computeLeagueRecords(league, streaks)

  return {
    matchIndex,
    timelines,
    streaks,
    champions,
    highlights,
    leaderStats,
    records,
    feed: buildActivityFeed(league),
  }
}
