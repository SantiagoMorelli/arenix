/**
 * Free tournament maker (sandnet.app/volleyball-tournament-maker).
 *
 * A quick tournament with no account: teams, a round robin (one table or
 * groups), optional finals, and only the final score of each match. It lives
 * in this browser's localStorage, nowhere else. Pure functions here; the
 * screen is src/free-tournament/.
 *
 * Shapes follow the app's tournaments (groups with teamIds and matches,
 * knockout rounds, match = { team1, team2, score1, score2, played }) so a
 * finished tournament can later be moved into a league.
 *
 *   tournament = {
 *     id, name, createdAt, updatedAt,
 *     scoring: 'points' | 'sets',      // 1 set (points) or best of 3 (sets won)
 *     finals: 'none' | 'final' | 'semis' | 'knockout',
 *     teams:  [{ id, name }],
 *     groups: [{ id, name, teamIds, matches: [{ id, round, team1, team2, score1, score2, played }] }],
 *     knockout: null | { rounds: [{ id, name, matches: [...] }] },
 *   }
 */
import { calcStandings } from './tournament.js'
import { getValidGroupOptions } from './teamBuilder.js'

export const STORAGE_KEY = 'sn-free-tournaments'
export const MIN_TEAMS = 3
export const MAX_TEAMS = 32

let counter = 0
function newId(prefix) {
  counter += 1
  const rand = Math.random().toString(36).slice(2, 8)
  return `${prefix}${Date.now().toString(36)}${rand}${counter}`
}

/** 1 (round robin), or the app's group counts (2, 4, 8 with 3+ teams each). */
export function groupOptions(numTeams) {
  return [1, ...getValidGroupOptions(numTeams)]
}

/** The app's first split into groups: team i goes to group i % numGroups. */
export function previewGroups(numTeams, numGroups) {
  const groups = Array.from({ length: numGroups }, () => [])
  for (let i = 0; i < numTeams; i++) groups[i % numGroups].push(i)
  return groups
}

/** Whether a split (lists of team indexes) uses every team once, 2+ per group. */
function validSplit(split, numTeams, numGroups) {
  if (!Array.isArray(split) || split.length !== numGroups) return false
  const seen = new Set(split.flat())
  return seen.size === numTeams && split.flat().length === numTeams &&
    [...seen].every(i => Number.isInteger(i) && i >= 0 && i < numTeams) &&
    split.every(g => g.length >= 2)
}

/** Finals that fit a format. Groups always go to a knockout (top 2 of each). */
export function finalsOptions(numTeams, numGroups) {
  if (numGroups > 1) return ['knockout']
  const opts = ['none', 'final']
  if (numTeams >= 4) opts.push('semis')
  return opts
}

/**
 * Round robin for one group (circle method): every team plays every other
 * team once, spread over rounds so nobody plays two in a row when it can be
 * avoided. With an odd number of teams one team rests each round.
 */
export function roundRobin(teamIds) {
  const ids = [...teamIds]
  if (ids.length < 2) return []
  if (ids.length % 2 === 1) ids.push(null) // bye
  const n = ids.length
  const rounds = []
  let rot = ids.slice(1)
  for (let r = 0; r < n - 1; r++) {
    const line = [ids[0], ...rot]
    const pairs = []
    for (let i = 0; i < n / 2; i++) {
      const a = line[i]
      const b = line[n - 1 - i]
      if (a == null || b == null) continue
      // Alternate sides so the fixed team isn't always listed first.
      pairs.push(r % 2 === 0 || i > 0 ? [a, b] : [b, a])
    }
    rounds.push(pairs)
    rot = [rot[rot.length - 1], ...rot.slice(0, -1)]
  }
  return rounds
}

function emptyMatch(extra = {}) {
  return { id: newId('m'), team1: null, team2: null, score1: null, score2: null, played: false, ...extra }
}

/**
 * Builds a new tournament from team names.
 * split: optional team indexes per group (from the groups preview).
 * @param {{ name?: string, teamNames: string[], numGroups?: number, finals?: string, scoring?: string, split?: number[][] }} opts
 */
export function createTournament({ name, teamNames, numGroups = 1, finals = 'none', scoring = 'points', split }) {
  const names = cleanTeamNames(teamNames)
  if (names.length < MIN_TEAMS) throw new Error(`Add at least ${MIN_TEAMS} teams`)
  if (names.length > MAX_TEAMS) throw new Error(`Up to ${MAX_TEAMS} teams`)
  const g = groupOptions(names.length).includes(numGroups) ? numGroups : 1
  const fin = finalsOptions(names.length, g).includes(finals) ? finals : finalsOptions(names.length, g)[0]

  const teams = names.map(n => ({ id: newId('t'), name: n }))
  const groups = Array.from({ length: g }, (_, i) => ({
    id: `g${i}`,
    name: g === 1 ? 'Table' : `Group ${String.fromCharCode(65 + i)}`,
    teamIds: [],
    matches: [],
  }))
  const plan = validSplit(split, teams.length, g) ? split : previewGroups(teams.length, g)
  plan.forEach((idxs, gi) => idxs.forEach(i => groups[gi].teamIds.push(teams[i].id)))
  for (const group of groups) {
    group.matches = roundRobin(group.teamIds).flatMap((pairs, r) =>
      pairs.map(([a, b]) => emptyMatch({ round: r + 1, team1: a, team2: b })))
  }

  const now = new Date().toISOString()
  return {
    id: newId('ft'),
    name: (name || '').trim() || 'Beach tournament',
    createdAt: now,
    updatedAt: now,
    scoring: scoring === 'sets' ? 'sets' : 'points',
    finals: fin,
    teams,
    groups,
    knockout: null,
  }
}

/** Trims, drops empty lines and repeated names (case-insensitive). */
export function cleanTeamNames(list) {
  const seen = new Set()
  const out = []
  for (const raw of list || []) {
    const n = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 40)
    if (!n) continue
    const key = n.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(n)
  }
  return out
}

export function teamLabel(t, id) {
  return t.teams.find(x => x.id === id)?.name || 'TBD'
}

const groupMatches = t => t.groups.flatMap(g => g.matches)
const knockoutMatches = t => (t.knockout?.rounds || []).flatMap(r => r.matches)
export const allMatches = t => [...groupMatches(t), ...knockoutMatches(t)]

export function groupsDone(t) {
  return groupMatches(t).every(m => m.played)
}

/**
 * Table for one group, best first: { teamId, played, wins, losses, pf, pa, pd }.
 * Teams level on every rule follow the order the organiser picked for them
 * (t.tieOrder[groupId]); rows still level carry _unresolvedTie.
 */
export function groupStandings(t, group) {
  const order = t.tieOrder?.[group.id] || []
  const seedMap = Object.fromEntries(order.map((id, i) => [id, i + 1]))
  return calcStandings(group, { tieBreakerMode: 'seed', seedMap })
}

/** How many top places of a group decide something (finals or the champion). */
function placesThatCount(t) {
  if (t.groups.length > 1) return 2
  return t.finals === 'semis' ? 4 : t.finals === 'final' ? 2 : 1
}

/**
 * Teams of a finished group that are level on every rule, in places that
 * decide something, and that the organiser hasn't ordered yet: a list of
 * runs, each a list of team ids in table order. Empty when nothing waits.
 */
export function pendingTies(t, group) {
  if (!group.matches.every(m => m.played)) return []
  const rows = groupStandings(t, group)
  const level = (a, b) => a.wins === b.wins && a.pd === b.pd && a.pf === b.pf
  const runs = []
  let i = 0
  while (i < rows.length) {
    let j = i + 1
    while (j < rows.length && rows[i]._unresolvedTie && rows[j]._unresolvedTie && level(rows[i], rows[j])) j++
    const run = rows.slice(i, j)
    if (run.length > 1 && run.some(r => !r._resolvedExplicitly) && i < placesThatCount(t)) {
      runs.push(run.map(r => r.teamId))
    }
    i = j
  }
  return runs
}

const anyPendingTie = t => t.groups.some(g => pendingTies(t, g).length > 0)

/** Finals once every group is done and no tie waits for the organiser. */
function finalsFor(t) {
  return groupsDone(t) && t.finals !== 'none' && !anyPendingTie(t) ? buildFinals(t) : null
}

/**
 * Saves the order the organiser picked for teams level on every rule (after
 * a coin toss or a play-off outside the app), then draws the finals if
 * nothing else waits.
 */
export function setTieOrder(t, groupId, teamIds) {
  if (t.knockout && knockoutMatches(t).some(m => m.played)) throw new Error('The finals have started')
  const next = clone(t)
  const kept = (next.tieOrder?.[groupId] || []).filter(id => !teamIds.includes(id))
  next.tieOrder = { ...(next.tieOrder || {}), [groupId]: [...teamIds, ...kept] }
  next.knockout = finalsFor(next)
  next.updatedAt = new Date().toISOString()
  return next
}

/** Whether a result can be saved: two whole numbers, no draw. */
export function validScore(s1, s2, scoring = 'points') {
  const a = Number(s1)
  const b = Number(s2)
  if (s1 === '' || s2 === '' || s1 == null || s2 == null) return 'Enter both scores'
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0) return 'Scores are whole numbers'
  if (a === b) return 'A match needs a winner'
  if (scoring === 'sets' && (Math.max(a, b) !== 2 || Math.min(a, b) > 1)) return 'Best of 3 ends 2–0 or 2–1'
  if (scoring === 'points' && Math.max(a, b) > 99) return 'That score looks too high'
  return null
}

function findMatch(t, matchId) {
  for (const g of t.groups) {
    const i = g.matches.findIndex(m => m.id === matchId)
    if (i >= 0) return { stage: 'group', group: g, idx: i, match: g.matches[i] }
  }
  const rounds = t.knockout?.rounds || []
  for (let r = 0; r < rounds.length; r++) {
    const i = rounds[r].matches.findIndex(m => m.id === matchId)
    if (i >= 0) return { stage: 'knockout', roundIdx: r, idx: i, match: rounds[r].matches[i] }
  }
  return null
}

/** Whether a played match can still be changed. */
export function canEdit(t, matchId) {
  const f = findMatch(t, matchId)
  if (!f) return false
  if (f.stage === 'group') return !t.knockout || !knockoutMatches(t).some(m => m.played)
  const next = t.knockout.rounds[f.roundIdx + 1]
  if (!next) return true
  return !next.matches[Math.floor(f.idx / 2)]?.played
}

const clone = t => JSON.parse(JSON.stringify(t))

/**
 * Saves a final score and returns the updated tournament (a copy). When the
 * last group match is in, the finals are drawn; a knockout winner moves on.
 */
export function recordResult(t, matchId, s1, s2) {
  const err = validScore(s1, s2, t.scoring)
  if (err) throw new Error(err)
  if (!canEdit(t, matchId) && findMatch(t, matchId)?.match.played) throw new Error('This result can no longer change')
  const next = clone(t)
  const f = findMatch(next, matchId)
  if (!f) throw new Error('Match not found')
  if (!f.match.team1 || !f.match.team2) throw new Error('Teams not decided yet')
  Object.assign(f.match, { score1: Number(s1), score2: Number(s2), played: true })

  if (f.stage === 'group') {
    // A changed result drops that group's picked tie order and redraws
    // finals that haven't started.
    if (next.tieOrder) delete next.tieOrder[f.group.id]
    next.knockout = finalsFor(next)
  } else {
    advanceWinner(next, f.roundIdx, f.idx)
  }
  next.updatedAt = new Date().toISOString()
  return next
}

/** Clears a result (only while it can still change). */
export function clearResult(t, matchId) {
  if (!canEdit(t, matchId)) throw new Error('This result can no longer change')
  const next = clone(t)
  const f = findMatch(next, matchId)
  Object.assign(f.match, { score1: null, score2: null, played: false })
  if (f.stage === 'group') {
    if (next.tieOrder) delete next.tieOrder[f.group.id]
    next.knockout = null
  } else advanceWinner(next, f.roundIdx, f.idx)
  next.updatedAt = new Date().toISOString()
  return next
}

export function winnerOf(m) {
  if (!m?.played) return null
  return m.score1 > m.score2 ? m.team1 : m.team2
}

function advanceWinner(t, roundIdx, idx) {
  const rounds = t.knockout.rounds
  const nextRound = rounds[roundIdx + 1]
  if (!nextRound) return
  const target = nextRound.matches[Math.floor(idx / 2)]
  const slot = idx % 2 === 0 ? 'team1' : 'team2'
  target[slot] = winnerOf(rounds[roundIdx].matches[idx])
  if (target.played && (!target.team1 || !target.team2)) {
    Object.assign(target, { score1: null, score2: null, played: false })
  }
}

function roundName(numMatches) {
  if (numMatches === 1) return 'Final'
  if (numMatches === 2) return 'Semi-finals'
  if (numMatches === 4) return 'Quarter-finals'
  return 'Round of 16'
}

/** Seeds the finals from the group tables. */
export function buildFinals(t) {
  let firstRound = []
  if (t.groups.length === 1) {
    const table = groupStandings(t, t.groups[0]).map(r => r.teamId)
    if (t.finals === 'final') firstRound = [[table[0], table[1]]]
    else if (t.finals === 'semis') firstRound = [[table[0], table[3]], [table[1], table[2]]]
  } else {
    // Group winners meet a runner-up from another group (A1–B2, B1–A2, ...).
    const tables = t.groups.map(g => groupStandings(t, g).map(r => r.teamId))
    const n = tables.length
    const pairs = tables.map((tb, i) => [tb[0], tables[(i + 1) % n][1]])
    // Order so A1 and B1 can only meet in the final.
    firstRound = n === 4 ? [pairs[0], pairs[2], pairs[1], pairs[3]] : pairs
  }
  if (!firstRound.length) return null

  const rounds = []
  let matches = firstRound.map(([a, b]) => emptyMatch({ team1: a || null, team2: b || null }))
  for (;;) {
    rounds.push({ id: `k${rounds.length}`, name: roundName(matches.length), matches })
    if (matches.length === 1) break
    matches = Array.from({ length: matches.length / 2 }, () => emptyMatch())
  }
  return { rounds }
}

/**
 * The winner when the tournament is over, else null: the final's winner, or
 * the top of the table when there are no finals.
 */
export function champion(t) {
  if (!groupsDone(t)) return null
  if (t.finals === 'none') return anyPendingTie(t) ? null : groupStandings(t, t.groups[0])[0]?.teamId || null
  const rounds = t.knockout?.rounds
  if (!rounds?.length) return null
  return winnerOf(rounds[rounds.length - 1].matches[0])
}

export function isFinished(t) {
  return champion(t) != null
}

/** Number of finals matches the format will have once they're drawn. */
export function finalsCount(t) {
  if (t.finals === 'final') return 1
  if (t.finals === 'semis') return 3
  if (t.finals === 'knockout') return t.groups.length * 2 - 1
  return 0
}

/** Played and total matches, finals included before they're drawn. */
export function progress(t) {
  const ms = allMatches(t)
  const total = groupMatches(t).length + (t.knockout ? knockoutMatches(t).length : finalsCount(t))
  return { played: ms.filter(m => m.played).length, total }
}

// ─── Saving in this browser ────────────────────────────────────────────────

export function loadAll(storage = globalThis.localStorage) {
  try {
    const list = JSON.parse(storage?.getItem(STORAGE_KEY) || '[]')
    return Array.isArray(list) ? list.filter(x => x && x.id && Array.isArray(x.groups)) : []
  } catch {
    return []
  }
}

/** Saves one tournament (newest first). Returns false if the browser refused. */
export function saveOne(t, storage = globalThis.localStorage) {
  try {
    const list = loadAll(storage).filter(x => x.id !== t.id)
    storage.setItem(STORAGE_KEY, JSON.stringify([t, ...list].slice(0, 20)))
    return true
  } catch {
    return false
  }
}

export function removeOne(id, storage = globalThis.localStorage) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(loadAll(storage).filter(x => x.id !== id)))
  } catch { /* nothing to do */ }
}
