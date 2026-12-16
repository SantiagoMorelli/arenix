/**
 * "What to film": the counters shown in a clips sheet, and the guide card
 * behind each one.
 *
 * Goals grow with the tournament instead of being fixed:
 *   plays        2 per match
 *   reactions    1 per player (in any match)
 *   interviews   before play: 1 per team (filmed from one of its matches)
 *                after the final: the 3 podium teams + the MVP
 *   moments      1 of each (arrival, warm-up, venue, crowd, podium), drone 2
 *
 * Each screen shows only its own counters: a match shows its plays, the
 * reactions of its players and the before-play interview of its teams;
 * "Tournament moments" shows the moments and the after-final interviews.
 *
 * Counting rules:
 *   - a match clip with no type counts as a play (most match clips are plays)
 *   - an interview filmed from a match is a before-play interview of the
 *     team its tagged players belong to; one filmed from Tournament moments
 *     is an after-final interview
 */
import { CLIP_TYPE_GROUPS, clipType } from './clipTypes'
import { getAllMatches } from './tournament'
import { getPodiumTeams } from './leagueInsights'
import { computePlayerStats } from './tournamentStats'
import { describeTeam } from './teamDisplay'
import { playersOfTeams } from './clipPlayers'

const typesOf = (groupId) => CLIP_TYPE_GROUPS.find(g => g.id === groupId)?.types || []

/**
 * The guide card behind each counter. `image` lives in public/what-to-film.
 *   kind:     upload kind for "Film this"
 *   clipType: type set on the upload (null: picked in the card, or none)
 *   choose:   types offered as chips in the card (first one preselected
 *             unless `optional`)
 */
export const FILM_GUIDES = {
  plays: {
    label: 'Plays',
    seconds: '8–15 s',
    what: 'A full rally: serve, attack, defense, the point.',
    where: 'Phone horizontal, behind the baseline and a bit high, with the whole court in the frame.',
    tip: 'Start before the serve and stop after the celebration. Keep the phone still.',
    kind: 'clip',
    choose: typesOf('play'),
    optional: true,
  },
  reactions: {
    label: 'Reactions',
    seconds: '3–5 s',
    what: 'A player’s face or gesture right after a big point.',
    where: 'Close, from the side of the court, the face filling most of the frame.',
    tip: 'Film right after a great point or a funny error. Short is fine.',
    kind: 'clip',
    choose: typesOf('reaction'),
  },
  interview_before: {
    label: 'Interview before play',
    seconds: '15–20 s',
    what: 'The team says who they are and how they feel before their first match.',
    where: 'Phone at eye level, close enough to hear them, with the sun on their faces.',
    tip: 'Ask one easy question, like “What’s your plan today?”. One take is enough.',
    kind: 'interview',
  },
  arrival: {
    label: 'Arrival',
    seconds: '5–10 s',
    what: 'Players walking in with their bags and the courts ahead.',
    where: 'From behind or the side, at walking height, courts in the background.',
    tip: 'Hold the phone still and let them walk out of the frame.',
    kind: 'clip',
    clipType: 'arrival',
  },
  warmup: {
    label: 'Warm-up',
    seconds: '5–10 s',
    what: 'Players passing and stretching before the first match.',
    where: 'From the sideline, wide enough to see several players.',
    tip: 'Slow pans only. Catch a few laughs.',
    kind: 'clip',
    clipType: 'warmup',
  },
  venue: {
    label: 'The venue',
    seconds: '5–10 s',
    what: 'The courts, the beach and the sea: where it all happens.',
    where: 'Wide, from a corner or a high spot, with the horizon level.',
    tip: 'Film it early, before the courts fill with bags.',
    kind: 'clip',
    clipType: 'venue',
  },
  crowd: {
    label: 'Crowd',
    seconds: '5–10 s',
    what: 'Friends and families watching and cheering.',
    where: 'From the court side, facing the people who watch.',
    tip: 'Film during a close match, when they cheer the most.',
    kind: 'clip',
    clipType: 'crowd',
  },
  drone: {
    label: 'Drone',
    seconds: '5–10 s',
    what: 'The courts from above, with players on them.',
    where: 'Straight down or a slow pass over the courts.',
    tip: 'One shot early and one during a match. Move slowly.',
    kind: 'clip',
    clipType: 'drone',
  },
  podium: {
    label: 'Podium',
    seconds: '5–10 s',
    what: 'The top teams together with the trophy.',
    where: 'In front of them at chest height, everyone in the frame.',
    tip: 'Count down so they lift the trophy and cheer at the same time.',
    kind: 'clip',
    clipType: 'podium',
  },
  interview_after: {
    label: 'Interviews after the final',
    seconds: '15–20 s',
    what: 'The 3 podium teams and the MVP talk about their day.',
    where: 'Phone at eye level, close enough to hear them, with the sun on their faces.',
    tip: 'Champions first. Ask “What was the best moment of the day?”.',
    kind: 'interview',
  },
}

export const imageFor = (guideId) => `/what-to-film/${guideId}.webp`

const MOMENTS = [
  { id: 'arrival', goal: 1 },
  { id: 'warmup', goal: 1 },
  { id: 'venue', goal: 1 },
  { id: 'crowd', goal: 1 },
  { id: 'drone', goal: 2 },
  { id: 'podium', goal: 1 },
]

const groupOf = (clip) => clipType(clip.clip_type)?.group || null
const tagsPlayer = (clip, ids) => (clip.players || []).some(p => ids.includes(p))
const teamLabel = (team, leaguePlayers) => describeTeam(team, leaguePlayers).text

/**
 * The podium as soon as the final is played (interviews start right after),
 * else the completed tournament's podium. [] while unknown.
 */
function podiumTeamIds(tournament) {
  const ko = tournament.knockout?.rounds || []
  const final = ko.find(r => r.id === 'final')?.matches?.[0]
  if (final?.played && final.winner) {
    const third = ko.find(r => r.id === 'third_place')?.matches?.[0]
    return [
      final.winner,
      final.winner === final.team1 ? final.team2 : final.team1,
      third?.played ? third.winner : null,
    ].filter(Boolean)
  }
  const p = getPodiumTeams(tournament)
  return p ? [p.firstTeamId, p.secondTeamId, p.thirdTeamId].filter(Boolean) : []
}

/** MVP of the tournament (best net points), once the final or the tournament is done. */
function mvpPlayerId(tournament, finished) {
  if (!finished) return null
  const stats = computePlayerStats(getAllMatches(tournament))
  let best = null
  for (const [pid, s] of Object.entries(stats)) {
    if (!best || s.net > best.net) best = { pid, net: s.net }
  }
  return best?.pid || null
}

/**
 * Counters for one clips sheet.
 *   clips: every ready clip of the tournament (fetchTournamentClips)
 *   match: the match the sheet is for, or null for Tournament moments
 * Returns [{ id, guide, have, goal, rows? }], where rows are the people a
 * counter is about ({ key, label, done, players }) and
 * guide is the FILM_GUIDES key.
 */
export function filmCounters({ tournament, leaguePlayers = [], clips = [], match = null }) {
  if (!tournament) return []
  const teams = tournament.teams || []
  const teamById = new Map(teams.map(t => [t.id, t]))

  if (match) {
    const mine = clips.filter(c => c.match_id === match.id && c.kind !== 'interview')
    const plays = mine.filter(c => !c.clip_type || groupOf(c) === 'play').length

    const players = [match.team1, match.team2].filter(Boolean).flatMap(id => playersOfTeams(tournament, leaguePlayers, [id]))
    const reactionClips = clips.filter(c => c.kind !== 'interview' && groupOf(c) === 'reaction')
    const reactionRows = players.map(p => ({
      key: p.id, label: p.name, players: [p.id],
      done: reactionClips.some(c => tagsPlayer(c, [p.id])),
    }))

    const matchInterviews = clips.filter(c => c.kind === 'interview' && c.scope !== 'tournament')
    const interviewRows = [match.team1, match.team2].filter(Boolean).map(id => {
      const team = teamById.get(id)
      const ids = team?.players || []
      return { key: id, label: teamLabel(team, leaguePlayers), players: ids, done: matchInterviews.some(c => tagsPlayer(c, ids)) }
    })

    return [
      { id: 'plays', guide: 'plays', have: plays, goal: 2 },
      { id: 'reactions', guide: 'reactions', have: reactionRows.filter(r => r.done).length, goal: reactionRows.length, rows: reactionRows },
      { id: 'interview_before', guide: 'interview_before', have: interviewRows.filter(r => r.done).length, goal: interviewRows.length, rows: interviewRows },
    ].filter(c => c.goal > 0)
  }

  // Tournament moments
  const moments = MOMENTS.map(m => ({
    id: m.id, guide: m.id, goal: m.goal,
    have: clips.filter(c => c.kind !== 'interview' && c.clip_type === m.id).length,
  }))

  const podium = podiumTeamIds(tournament)
  const finished = podium.length > 0
  const mvp = mvpPlayerId(tournament, finished)
  const afterInterviews = clips.filter(c => c.kind === 'interview' && c.scope === 'tournament')
  const PLACES = ['Champions', 'Runners-up', '3rd place']
  const targets = [0, 1, 2].map(i => {
    const team = teamById.get(podium[i])
    return team
      ? { key: team.id, label: `${PLACES[i]}: ${teamLabel(team, leaguePlayers)}`, players: team.players || [] }
      : { key: `place${i}`, label: PLACES[i], players: [] }
  })
  const mvpName = mvp && playersOfTeams(tournament, leaguePlayers).find(p => p.id === mvp)?.name
  targets.push(mvp ? { key: `mvp:${mvp}`, label: `MVP: ${mvpName || 'Player'}`, players: [mvp] } : { key: 'mvp', label: 'MVP', players: [] })

  // Tagged interviews go to their team or player; untagged ones fill the
  // remaining places in order, so the counter still moves without tags.
  const used = new Set()
  const rows = targets.map(t => {
    const hit = t.players.length && afterInterviews.find(c => !used.has(c.id) && tagsPlayer(c, t.players))
    if (hit) used.add(hit.id)
    return { ...t, done: !!hit }
  })
  for (const c of afterInterviews) {
    if (used.has(c.id) || (c.players || []).length) continue
    const free = rows.find(r => !r.done)
    if (!free) break
    free.done = true
    used.add(c.id)
  }

  return [
    ...moments,
    { id: 'interview_after', guide: 'interview_after', have: rows.filter(r => r.done).length, goal: rows.length, rows },
  ]
}

/** Players of the tournament that no clip or interview is tagged with yet. */
export function playersWithoutClips({ tournament, leaguePlayers = [], clips = [] }) {
  const tagged = new Set(clips.flatMap(c => c.players || []))
  return playersOfTeams(tournament, leaguePlayers).filter(p => !tagged.has(p.id))
}
