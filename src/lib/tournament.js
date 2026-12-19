import { uid } from './utils.js'
import { applyH2HTieBreakers, matchPoints } from './standings.js'

// ─── Basic lookup ──────────────────────────────────────────────────────────────
export function teamName(teams, id) {
  return teams.find(t => t.id === id)?.name || '?'
}

/** True for a name the app made up ("Team 1") or a missing one. Screens show
 *  the players' names in its place, and keep a name the admin chose. */
export function isDefaultTeamName(name) {
  return !name || name === '?' || /^team\s*\d+$/i.test(name.trim())
}

// ─── Head-to-head stats between two teams ─────────────────────────────────────
export function h2hStats(idA, idB, matches) {
  const s = { [idA]: { pts: 0, gd: 0 }, [idB]: { pts: 0, gd: 0 } }
  ;(matches || [])
    .filter(m => m.played &&
      ((m.team1 === idA && m.team2 === idB) || (m.team1 === idB && m.team2 === idA)))
    .forEach(m => {
      const [p1, p2] = matchPoints(m) // points, also for best of 3
      s[m.team1].gd += p1 - p2; s[m.team2].gd += p2 - p1
      if (m.score1 > m.score2) s[m.team1].pts += 1; else s[m.team2].pts += 1 // W=1, L=0
    })
  return s
}

// ─── Standings calculator (group, legacy-compatible) ──────────────────────────
export function calcStandings(group, options = {}) {
  const rows = group.teamIds.map(teamId => {
    let mp = 0, pf = 0, pa = 0, played = 0, wins = 0, losses = 0
    ;(group.matches || [])
      .filter(m => m.played && (m.team1 === teamId || m.team2 === teamId))
      .forEach(m => {
        played++
        const isT1 = m.team1 === teamId
        const scored   = isT1 ? m.score1 : m.score2
        const conceded = isT1 ? m.score2 : m.score1
        const [p1, p2] = matchPoints(m) // points, also for best of 3
        pf += isT1 ? p1 : p2; pa += isT1 ? p2 : p1
        if (scored > conceded) { mp += 1; wins++ }
        else                   {          losses++ }
      })
    return { teamId, played, wins, losses, pf, pa, pd: pf - pa, mp }
  }).sort((a, b) => b.mp - a.mp)

  // Re-map to the shape expected by applyH2HTieBreakers (id/pts) then map back.
  const normalised = rows.map(r => ({ ...r, id: r.teamId, pts: r.mp }))
  return applyH2HTieBreakers(normalised, group.matches || [], options).map(r => {
    const { id, pts, ...rest } = r // eslint-disable-line no-unused-vars
    return rest
  })
}

// ─── Knockout bracket builder ─────────────────────────────────────────────────
export function buildKnockout(groups, options = {}) {
  const qualifiers = groups.flatMap((g, gi) => {
    const standings = calcStandings(g, options)
    return standings.slice(0, 2).map((s, pos) => ({ teamId: s.teamId, position: pos, groupIdx: gi }))
  })

  const n = groups.length
  const firstPlace  = qualifiers.filter(q => q.position === 0)
  const secondPlace = qualifiers.filter(q => q.position === 1)

  const firstRoundMatches = firstPlace.map((fp, i) => ({
    id: uid(),
    team1: fp.teamId,
    team2: secondPlace[(i + 1) % n].teamId,
    played: false, winner: null, score1: 0, score2: 0,
  }))

  const totalQualifiers = firstRoundMatches.length * 2

  const rounds = []
  const firstRoundName =
    totalQualifiers >= 16 ? 'Round of 16' :
    totalQualifiers >= 8  ? 'Quarter-finals' :
    'Semi-finals'

  let currentMatches = firstRoundMatches
  let currentId = totalQualifiers >= 16 ? 'r16' : totalQualifiers >= 8 ? 'qf' : 'semi'
  let currentName = firstRoundName

  while (currentMatches.length > 1) {
    rounds.push({ id: currentId, name: currentName, matches: currentMatches })
    const nextCount = Math.ceil(currentMatches.length / 2)
    const nextMatches = Array.from({ length: nextCount }, () => ({
      id: uid(), team1: null, team2: null, played: false, winner: null, score1: 0, score2: 0,
    }))
    currentMatches = nextMatches
    if (currentId === 'r16')    { currentId = 'qf';    currentName = 'Quarter-finals' }
    else if (currentId === 'qf') { currentId = 'semi';  currentName = 'Semi-finals' }
    else                         { currentId = 'final'; currentName = 'Final'; break }
  }

  const finalMatch = {
    id: uid(), team1: null, team2: null, played: false, winner: null, score1: 0, score2: 0,
  }
  rounds.push({ id: 'final', name: 'Final', matches: [finalMatch] })

  const thirdMatch = {
    id: uid(), team1: null, team2: null, played: false, winner: null, score1: 0, score2: 0,
  }
  rounds.push({ id: 'third_place', name: '3rd Place', matches: [thirdMatch] })

  return { rounds }
}

// ─── Build final only (for round-robin) ───────────────────────────────────────
export function buildFinalOnly(standings) {
  const finalMatch = {
    id: uid(), 
    team1: standings[0]?.id || null, 
    team2: standings[1]?.id || null, 
    played: false, winner: null, score1: 0, score2: 0,
  }

  // We can include a 3rd place match for 3rd vs 4th if there are at least 4 teams, 
  // or just leave it empty to match UI structure.
  const thirdMatch = {
    id: uid(), 
    team1: standings[2]?.id || null, 
    team2: standings[3]?.id || null, 
    played: false, winner: null, score1: 0, score2: 0,
  }

  return {
    rounds: [
      { id: 'final', name: 'Final', matches: [finalMatch] },
      { id: 'third_place', name: '3rd Place', matches: [thirdMatch] }
    ]
  }
}

// ─── Group standings (enriched with player names) ─────────────────────────────
export function calcGroupStandings(group, teams, players = [], options = {}) {
  const rows = group.teamIds.map(teamId => {
    let wins = 0, losses = 0, pf = 0, pa = 0
    group.matches
      .filter(m => m.played && (m.team1 === teamId || m.team2 === teamId))
      .forEach(m => {
        const scored   = m.team1 === teamId ? m.score1 : m.score2
        const conceded = m.team1 === teamId ? m.score2 : m.score1
        const [p1, p2] = matchPoints(m) // points, also for best of 3
        pf += m.team1 === teamId ? p1 : p2
        pa += m.team1 === teamId ? p2 : p1
        if (scored > conceded) wins++; else losses++
      })

    const t = teams.find(x => x.id === teamId)
    const playerNames = (t?.players || []).map(pid => {
      const p = players.find(x => x.id === pid)
      return p ? (p.displayName || p.nickname || p.name) : 'Unknown'
    }).join(' · ')

    return { id: teamId, name: teamName(teams, teamId), playerNames, wins, losses, pf, pa, pd: pf - pa, pts: wins }
  }).sort((a, b) => b.pts - a.pts)
  return applyH2HTieBreakers(rows, group.matches || [], options)
}

// ─── Overall standings across all teams ───────────────────────────────────────
export function calcOverallStandings(teams, matches, players = [], options = {}) {
  const pool = matches || []
  const rows = teams.map(tm => {
    let wins = 0, losses = 0, pf = 0, pa = 0
    pool
      .filter(m => m.played && (m.team1 === tm.id || m.team2 === tm.id))
      .forEach(m => {
        const scored   = m.team1 === tm.id ? m.score1 : m.score2
        const conceded = m.team1 === tm.id ? m.score2 : m.score1
        const [p1, p2] = matchPoints(m) // points, also for best of 3
        pf += m.team1 === tm.id ? p1 : p2
        pa += m.team1 === tm.id ? p2 : p1
        if (scored > conceded) wins++; else losses++
      })

    const playerNames = (tm.players || []).map(pid => {
      const p = players.find(x => x.id === pid)
      return p ? (p.displayName || p.nickname || p.name) : 'Unknown'
    }).join(' · ')

    return { id: tm.id, name: tm.name, playerNames, wins, losses, pf, pa, pd: pf - pa, pts: wins }
  }).sort((a, b) => b.pts - a.pts)
  return applyH2HTieBreakers(rows, pool, options)
}

// ─── Flatten all matches across groups + knockout + freeplay ──────────────────
export function getAllMatches(tournament) {
  return [
    ...(tournament.groups || []).flatMap(g =>
      g.matches.map(m => ({ ...m, label: g.name }))
    ),
    ...(tournament.knockout?.rounds || []).flatMap(r =>
      r.matches.map(m => ({ ...m, label: roundLabel(r.id) }))
    ),
    ...(tournament.matches || []).map((m, i) => ({ ...m, label: `Match ${i + 1}` })),
  ]
}

// ─── Round label ──────────────────────────────────────────────────────────────
export function roundLabel(id) {
  return (
    { final: 'Final', semi: 'Semi-final', quarter: 'Quarter-final',
      third_place: '3rd Place', r16: 'Round of 16' }[id] || id
  )
}

// ─── Ready to close? ─────────────────────────────────────────────────────────
/**
 * Whether a running tournament has finished its games and only needs closing.
 * Only once the knockout final is played: never during the group stage or a
 * round robin, where the knockout (or the final) is still to be generated.
 * Returns { ready, thirdPending } — thirdPending when a 3rd-place match with
 * both teams set is still unplayed (close now, or play it first). Once that
 * match is played too, it is plainly ready again.
 */
export function readyToClose(tournament) {
  const no = { ready: false, thirdPending: false }
  if (!tournament || tournament.status === 'completed' || tournament.phase === 'setup') return no
  const rounds = tournament.knockout?.rounds || []
  const final = rounds.find(r => r.id === 'final')?.matches?.[0]
  if (!final?.played) return no
  const third = rounds.find(r => r.id === 'third_place')?.matches?.[0]
  return {
    ready: true,
    thirdPending: !!(third && third.team1 && third.team2 && !third.played),
  }
}

// ─── Ready for the knockout / final? ─────────────────────────────────────────
/**
 * Whether a running tournament has played its whole first stage and the next
 * one isn't made yet: every group match (phase 'group'), or every match of a
 * round robin (phase freeplay/group/setup), with at least one match.
 */
export function readyToAdvance(tournament) {
  if (!tournament || tournament.status === 'completed') return false
  const groups = tournament.groups || []
  const inStage = groups.length
    ? tournament.phase === 'group'
    : ['freeplay', 'group', 'setup'].includes(tournament.phase)
  if (!inStage) return false
  const stage = groups.length ? groups.flatMap(g => g.matches || []) : (tournament.matches || [])
  return stage.length > 0 && stage.every(m => m.played)
}

// ─── Ties that block the next stage ───────────────────────────────────────────
/**
 * Whether the top 3 of any group (or of the round robin) still has a tie that
 * no rule settles. Returns { hasTie, groupNames } — groupNames lists the
 * groups with a tie (empty for a round robin).
 */
export function findUnresolvedTies(tournament, players = [], options = {}) {
  const { groups = [], teams = [], matches = [] } = tournament || {}
  const unresolved = rows => rows.slice(0, 3).some(t => t._unresolvedTie && !t._resolvedExplicitly)
  if (groups.length) {
    const groupNames = groups
      .filter(g => unresolved(calcGroupStandings(g, teams, players, options)))
      .map(g => g.name)
    return { hasTie: groupNames.length > 0, groupNames }
  }
  return { hasTie: unresolved(calcOverallStandings(teams, matches, players, options)), groupNames: [] }
}

/**
 * A match someone started scoring live and hasn't saved: a scorer claimed it
 * (Play live) and it isn't played yet. Going back from the setup screen or
 * cancelling at 0-0 drops the claim, so an untouched match never looks live.
 */
export function isMatchLive(match) {
  return !!match && !match.played && !!match.startedAt
}

/**
 * True when the match on the server is no longer this phone's to finish:
 * another phone took it over ("Resume here"), or it is already played
 * (finished on another phone, or its score entered by hand). `info` is what
 * fetchMatchScorer returns; null (couldn't check) counts as not moved.
 */
export function scorerMovedAway(info, deviceId) {
  if (!info || !deviceId) return false
  if (info.played) return info.scorerDevice !== deviceId
  return !!info.scorerDevice && info.scorerDevice !== deviceId
}
