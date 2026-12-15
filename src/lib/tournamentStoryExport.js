/**
 * tournamentStoryExport — builds a single JSON "story pack" of a completed
 * tournament, meant to feed an automated video production pipeline
 * (narration script, on-screen graphics, and syncing phone clips to points
 * by their recording time).
 *
 * Pure function over the league object loaded by useLeague. No React,
 * no Supabase.
 */
import { calculateExpectedScore } from './elo.js'
import { computePlayerStats, computeMatchRecords } from './tournamentStats.js'
import { computeEloTimelines, getPodiumTeams } from './leagueInsights.js'
import { calcOverallStandings } from './standings.js'
import { attachDriveToExport } from './storyExportDrive.js'

export const STORY_EXPORT_VERSION = 1
const BASE_ELO = 1000

const iso = (ms) => (typeof ms === 'number' && ms > 0 ? new Date(ms).toISOString() : null)

function playerLabel(p) {
  return p?.displayName || p?.name || 'Unknown'
}

/** Point entries only (bookkeeping rows have no `team`), ordered by time. */
function pointEntries(log) {
  return (log || [])
    .filter(e => e && e.team)
    .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0))
}

/** Set scores from the stored `sets` array, falling back to the point log. */
function setScores(match) {
  if (Array.isArray(match.sets) && match.sets.length) {
    return match.sets.map((s, i) => ({
      set: i + 1,
      team1: s?.s1 ?? s?.score1 ?? s?.t1 ?? (Array.isArray(s) ? s[0] : null),
      team2: s?.s2 ?? s?.score2 ?? s?.t2 ?? (Array.isArray(s) ? s[1] : null),
    }))
  }
  const pts = pointEntries(match.log)
  const bySet = new Map()
  for (const e of pts) bySet.set(e.setNum, { set: e.setNum, team1: e.t1, team2: e.t2 })
  return [...bySet.values()].sort((a, b) => a.set - b.set)
}

/** Largest deficit the eventual set winner came back from, per set. */
function comebacks(pts) {
  const out = []
  const sets = [...new Set(pts.map(e => e.setNum))]
  for (const sn of sets) {
    const entries = pts.filter(e => e.setNum === sn)
    const last = entries[entries.length - 1]
    if (!last) continue
    const winner = last.t1 > last.t2 ? 1 : 2
    let maxDeficit = 0
    let at = null
    for (const e of entries) {
      const deficit = winner === 1 ? e.t2 - e.t1 : e.t1 - e.t2
      if (deficit > maxDeficit) { maxDeficit = deficit; at = `${e.t1}-${e.t2}` }
    }
    if (maxDeficit >= 3) out.push({ set: sn, team: winner, deficit: maxDeficit, worstScore: at })
  }
  return out
}

/**
 * Points-to-win isn't stored, so infer each set's target from its final score:
 * a win by more than 2 ends exactly at the target; a win by 2 is read as the
 * largest standard target (7/11/15/21/25) not above the winner's score.
 */
const STANDARD_TARGETS = [7, 11, 15, 21, 25]
function setTargets(pts) {
  const last = new Map()
  for (const e of pts) last.set(e.setNum, e)
  const out = new Map()
  for (const [sn, e] of last) {
    const w = Math.max(e.t1, e.t2), l = Math.min(e.t1, e.t2)
    if (w - l > 2) out.set(sn, w)
    else out.set(sn, [...STANDARD_TARGETS].reverse().find(t => t <= w) ?? w)
  }
  return out
}

/** Set (or match) point: the leader is one point away from winning the set. */
function isGamePoint(score, opp, target) {
  return target != null && score + 1 >= target && score - opp >= 1
}

/**
 * @param {object} league      full league object from useLeague
 * @param {string} tournamentId
 * @returns {object} story pack (JSON-serialisable)
 */
export function buildTournamentStoryExport(league, tournamentId) {
  const tournament = (league?.tournaments || []).find(t => t.id === tournamentId)
  if (!tournament) throw new Error('Tournament not found')

  const leaguePlayers = league.players || []
  const playerById = new Map(leaguePlayers.map(p => [p.id, p]))
  const teams = tournament.teams || []
  const teamById = new Map(teams.map(t => [t.id, t]))
  const nameOf = pid => (pid ? playerLabel(playerById.get(pid)) : null)
  const teamName = tid => teamById.get(tid)?.name ?? null

  // ── Elo / league ranking before & after ────────────────────────────────────
  const timelines = computeEloTimelines(league)
  const snapIdx = timelines.snapshots.findIndex(s => s.tournamentId === tournament.id)
  const eloBefore = {}
  const eloAfter = {}
  for (const p of leaguePlayers) {
    const curve = timelines.byPlayer.get(p.id)
    if (snapIdx >= 0 && curve) {
      eloBefore[p.id] = curve[snapIdx]?.elo ?? BASE_ELO
      eloAfter[p.id] = curve[snapIdx + 1]?.elo ?? null
    } else {
      eloBefore[p.id] = p.elo ?? BASE_ELO
      eloAfter[p.id] = null
    }
  }
  const rankBeforeMap = snapIdx > 0 ? timelines.ranks[snapIdx - 1] : null
  const rankAfterMap = snapIdx >= 0 ? timelines.ranks[snapIdx] : null

  const teamAvg = (tid, elos) => {
    const ids = teamById.get(tid)?.players || []
    if (!ids.length) return BASE_ELO
    return ids.reduce((s, pid) => s + (elos[pid] ?? BASE_ELO), 0) / ids.length
  }

  // ── Collect matches with their phase context ───────────────────────────────
  const raw = []
  for (const g of tournament.groups || []) {
    for (const m of g.matches || []) raw.push({ m, phase: 'group', group: g.name, round: null })
  }
  ;(tournament.knockout?.rounds || []).forEach((r, i) => {
    for (const m of r.matches || []) raw.push({ m, phase: 'knockout', group: null, round: r.id, roundName: r.name, roundOrder: i })
  })
  for (const m of tournament.matches || []) raw.push({ m, phase: 'freeplay', group: null, round: null })

  // Chronological order: real first-point time when available, else group → KO.
  const firstTs = m => pointEntries(m.log)[0]?.timestamp ?? null
  const phaseRank = r => (r.phase === 'group' ? 0 : r.phase === 'knockout' ? 1 + (r.roundOrder ?? 0) : 99)
  raw.sort((a, b) => {
    const pa = phaseRank(a), pb = phaseRank(b)
    if (pa !== pb) return pa - pb
    const ta = firstTs(a.m), tb = firstTs(b.m)
    if (ta && tb) return ta - tb
    return String(a.m.createdAt || '').localeCompare(String(b.m.createdAt || ''))
  })

  // Running Elo through the tournament → pre-match win probabilities (upsets).
  const running = { ...eloBefore }

  const matches = raw.map(({ m, phase, group, round, roundName }, idx) => {
    const pts = pointEntries(m.log)
    const targets = setTargets(pts)
    const t1Elo = teamAvg(m.team1, running)
    const t2Elo = teamAvg(m.team2, running)
    const t1WinProb = m.team1 && m.team2 ? calculateExpectedScore(t1Elo, t2Elo) : null

    if (m.played && m.winner && t1WinProb != null) {
      const s1 = m.winner === m.team1 ? 1 : 0
      const k = phase === 'knockout' ? (round === 'final' ? 40 : round === 'semi' ? 30 : 25) : 20
      const d1 = Math.round(k * (s1 - t1WinProb))
      const d2 = Math.round(k * ((1 - s1) - (1 - t1WinProb)))
      for (const pid of teamById.get(m.team1)?.players || []) running[pid] = (running[pid] ?? BASE_ELO) + d1
      for (const pid of teamById.get(m.team2)?.players || []) running[pid] = (running[pid] ?? BASE_ELO) + d2
    }

    const winnerProb = m.winner === m.team1 ? t1WinProb : m.winner === m.team2 && t1WinProb != null ? 1 - t1WinProb : null

    const points = pts.map((e, i) => {
      const prev = i > 0 && pts[i - 1].setNum === e.setNum ? pts[i - 1] : { t1: 0, t2: 0 }
      const target = targets.get(e.setNum)
      return {
      time: iso(e.timestamp),
      ms: e.timestamp ?? null,
      set: e.setNum,
      point: e.pointNum,
      wonBy: e.team === 1 ? 'team1' : 'team2',
      score: [e.t1, e.t2],
      type: e.pointType ?? null,
      scorer: nameOf(e.scoringPlayerId),
      errorBy: nameOf(e.errorPlayerId),
      errorType: e.errorType ?? null,
      server: nameOf(e.serverPlayerId),
      streak: e.streak ?? null,
      // Was this rally played at set point (for either side)?
      playedAtSetPoint: isGamePoint(prev.t1, prev.t2, target) || isGamePoint(prev.t2, prev.t1, target),
    }})

    const longestRally = pts.slice(1).reduce((best, e, i) => {
      const gap = (e.timestamp || 0) - (pts[i].timestamp || 0)
      return gap > (best?.seconds ?? 0) * 1000 ? { seconds: Math.round(gap / 1000), endedAt: iso(e.timestamp), score: [e.t1, e.t2] } : best
    }, null)

    return {
      id: m.id,
      order: idx + 1,
      phase,
      group,
      round,
      roundName: roundName ?? null,
      team1: { id: m.team1, name: teamName(m.team1), players: (teamById.get(m.team1)?.players || []).map(nameOf) },
      team2: { id: m.team2, name: teamName(m.team2), players: (teamById.get(m.team2)?.players || []).map(nameOf) },
      played: !!m.played,
      score: [m.score1 ?? null, m.score2 ?? null],
      sets: setScores(m),
      winner: m.winner ? teamName(m.winner) : null,
      startedAt: iso(pts[0]?.timestamp),
      endedAt: iso(pts[pts.length - 1]?.timestamp),
      durationMin: pts.length > 1 ? Math.round((pts[pts.length - 1].timestamp - pts[0].timestamp) / 60000) : null,
      hasPointLog: pts.length > 0,
      preMatchWinProb: t1WinProb == null ? null : { team1: +t1WinProb.toFixed(3), team2: +(1 - t1WinProb).toFixed(3) },
      upset: winnerProb != null && winnerProb < 0.4,
      winnerPreMatchProb: winnerProb == null ? null : +winnerProb.toFixed(3),
      comebacks: comebacks(pts),
      longestRally,
      points,
    }
  })

  // ── Teams ───────────────────────────────────────────────────────────────────
  const preRank = [...teams]
    .map(t => ({ id: t.id, elo: teamAvg(t.id, eloBefore) }))
    .sort((a, b) => b.elo - a.elo)
  const teamsOut = teams.map(t => ({
    id: t.id,
    name: t.name,
    players: (t.players || []).map(pid => ({
      id: pid,
      name: nameOf(pid),
      eloBefore: eloBefore[pid] ?? null,
      eloAfter: eloAfter[pid],
      leagueRankBefore: rankBeforeMap?.get(pid) ?? null,
      leagueRankAfter: rankAfterMap?.get(pid) ?? null,
    })),
    avgEloBefore: Math.round(teamAvg(t.id, eloBefore)),
    seedByElo: preRank.findIndex(r => r.id === t.id) + 1,
    group: (tournament.groups || []).find(g => (g.teamIds || []).includes(t.id))?.name ?? null,
  }))

  // ── Group standings ─────────────────────────────────────────────────────────
  const groups = (tournament.groups || []).map(g => ({
    name: g.name,
    standings: calcOverallStandings(
      teams.filter(t => (g.teamIds || []).includes(t.id)),
      g.matches || [],
      leaguePlayers,
      tournament.tieBreakerConfig || {},
    ).map((row, i) => ({ position: i + 1, team: row.name, wins: row.wins, losses: row.losses, pointsFor: row.pf, pointsAgainst: row.pa, diff: row.pd })),
  }))

  // ── Podium ──────────────────────────────────────────────────────────────────
  const podium = getPodiumTeams(tournament)

  // ── Player stats & awards ───────────────────────────────────────────────────
  const allMatches = raw.map(r => r.m)
  const statsMap = computePlayerStats(allMatches)
  const playerStats = Object.entries(statsMap)
    .map(([pid, s]) => ({ id: pid, name: nameOf(pid), team: teams.find(t => (t.players || []).includes(pid))?.name ?? null, ...s }))
    .sort((a, b) => b.points - a.points)
  const top = (key, min = 1) => {
    const best = [...playerStats].sort((a, b) => (b[key] || 0) - (a[key] || 0))[0]
    return best && (best[key] || 0) >= min ? { name: best.name, team: best.team, value: best[key] } : null
  }
  const awards = {
    topScorer: top('points'),
    mostAces: top('aces'),
    mostSpikes: top('spikes'),
    mostBlocks: top('blocks'),
    mostTips: top('tips'),
    bestServer: (() => {
      const best = playerStats.filter(p => p.serves >= 10).sort((a, b) => b.serveWinPct - a.serveWinPct)[0]
      return best ? { name: best.name, team: best.team, value: best.serveWinPct, unit: '%' } : null
    })(),
  }

  // ── Records ─────────────────────────────────────────────────────────────────
  const rec = computeMatchRecords(allMatches)
  const ref = m => (m ? { matchId: m.id, label: `${teamName(m.team1)} vs ${teamName(m.team2)}`, score: [m.score1, m.score2] } : null)
  const records = rec ? {
    mostDominant: rec.mostDominant ? { ...ref(rec.mostDominant), diff: rec.dominance } : null,
    highestScoring: rec.highestScoring ? { ...ref(rec.highestScoring), totalPoints: rec.highScore } : null,
    longestStreak: rec.longestStreak ? { ...ref(rec.longestStreak.match), streak: rec.longestStreak.streak, team: rec.longestStreak.team === 1 ? teamName(rec.longestStreak.match.team1) : teamName(rec.longestStreak.match.team2) } : null,
    biggestComeback: rec.biggestComeback ? { ...ref(rec.biggestComeback.match), team: teamName(rec.biggestComeback.team), deficit: rec.biggestComeback.deficit } : null,
    longestMatch: rec.longestGame ? { ...ref(rec.longestGame.match), minutes: Math.round(rec.longestGame.duration / 60000) } : null,
    longestRally: rec.longestRally ? { ...ref(rec.longestRally.match), seconds: Math.round(rec.longestRally.duration / 1000) } : null,
    biggestUpset: (() => {
      const u = matches.filter(m => m.winnerPreMatchProb != null).sort((a, b) => a.winnerPreMatchProb - b.winnerPreMatchProb)[0]
      return u && u.winnerPreMatchProb < 0.5 ? { matchId: u.id, label: `${u.team1.name} vs ${u.team2.name}`, winner: u.winner, winnerPreMatchProb: u.winnerPreMatchProb } : null
    })(),
  } : null

  // ── League movement (biggest risers / fallers among participants) ──────────
  const participants = teamsOut.flatMap(t => t.players.map(p => ({ ...p, team: t.name })))
  const movement = participants
    .filter(p => p.leagueRankBefore != null && p.leagueRankAfter != null)
    .map(p => ({ name: p.name, team: p.team, from: p.leagueRankBefore, to: p.leagueRankAfter, change: p.leagueRankBefore - p.leagueRankAfter, eloChange: p.eloAfter != null ? p.eloAfter - p.eloBefore : null }))
    .sort((a, b) => b.change - a.change)

  const leagueTable = (map) => map
    ? [...map.entries()].sort((a, b) => a[1] - b[1]).map(([pid, rank]) => ({ rank, name: nameOf(pid) }))
    : null

  const allTimes = matches.flatMap(m => [m.startedAt, m.endedAt]).filter(Boolean).sort()

  return {
    exportVersion: STORY_EXPORT_VERSION,
    generatedAt: new Date().toISOString(),
    notes: {
      timestamps: 'Point times come from the scorer phone clock (UTC ISO). Sync clips by recording time + group/court.',
      winProb: 'Pre-match win probabilities replay Elo through the tournament in played order; approximate.',
      pointsWithoutLog: 'Matches with hasPointLog=false were scored manually: no point times or point types.',
    },
    league: { id: league.id, name: league.name, location: league.location ?? null, season: league.season ?? null },
    tournament: {
      id: tournament.id,
      name: tournament.name,
      date: tournament.date,
      status: tournament.status,
      teamSize: tournament.teamSize,
      setsPerMatch: tournament.setsPerMatch,
      eloProcessed: !!tournament.elo_processed,
      firstPointAt: allTimes[0] ?? null,
      lastPointAt: allTimes[allTimes.length - 1] ?? null,
    },
    podium: podium ? {
      champion: teamName(podium.firstTeamId),
      runnerUp: teamName(podium.secondTeamId),
      third: teamName(podium.thirdTeamId),
    } : null,
    teams: teamsOut.sort((a, b) => a.seedByElo - b.seedByElo),
    groups,
    matches,
    playerStats,
    awards,
    records,
    league_movement: {
      participants: movement,
      tableBefore: leagueTable(rankBeforeMap),
      tableAfter: leagueTable(rankAfterMap),
    },
  }
}

/** Triggers a browser download of the story pack as JSON. */
/**
 * extras (optional): { drive: tournament_drive row, clips: match_clips rows }
 * → adds tournament.drive and matches[].clips, like /api/story-export.
 */
export function downloadTournamentStoryExport(league, tournamentId, extras = null) {
  const base = buildTournamentStoryExport(league, tournamentId)
  const data = extras ? attachDriveToExport(base, extras.drive, extras.clips) : base
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${(data.tournament.name || 'tournament').replace(/\s+/g, '_')}_Story_Export.json`
  a.click()
  URL.revokeObjectURL(url)
}
