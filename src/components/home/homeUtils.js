/** Shared helpers for the home and explore screens. */

export function hueFromString(str) {
  if (!str) return 200
  let h = 0
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) & 0xffff
  return h % 360
}

export function leagueColor(league) {
  return `oklch(0.58 0.14 ${hueFromString(league?.id || league?.name)})`
}

export function formatWhen(val) {
  if (!val) return ''
  const d = new Date(val)
  if (isNaN(d.getTime())) return ''
  const diff = Math.floor((new Date() - d) / 86400000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

// 'live' if actively running (has a phase beyond setup), 'open' if in setup, 'completed' if done
export function tournamentDisplayStatus(t) {
  if (t.status === 'completed') return 'completed'
  if (!t.phase || t.phase === 'setup') return 'open'
  return 'live'
}

/** Live tournaments across public leagues, joined leagues first. */
export function liveTournaments(publicLeagues, joinedIds = new Set()) {
  const out = []
  for (const l of publicLeagues || []) {
    for (const t of l.tournaments || []) {
      if (tournamentDisplayStatus(t) === 'live') out.push({ ...t, league: l, joined: joinedIds.has(l.id) })
    }
  }
  out.sort((a, b) => Number(b.joined) - Number(a.joined))
  return out
}

/** Ids of the leagues that have a tournament being played now. */
export function liveLeagueIds(publicLeagues) {
  return new Set(
    (publicLeagues || [])
      .filter(l => (l.tournaments || []).some(t => tournamentDisplayStatus(t) === 'live'))
      .map(l => l.id),
  )
}

/**
 * The word shown above a notification (panel and toast) in place of an
 * icon, and its colour: success for live, free for free play.
 */
const NOTIF_KICKER = {
  league_welcome:      ['Welcome'],
  profile_linked:      ['Profile linked'],
  profile_unlinked:    ['Profile unlinked'],
  role_admin:          ['Admin'],
  scorer_assigned:     ['Scorer'],
  camera_assigned:     ['Camera'],
  tournament_started:  ['Live', 'success'],
  tournament_finished: ['Final'],
  match_result:        ['Result'],
  member_joined:       ['New member'],
  free_play_added:     ['Free play', 'free'],
}

export function notificationKicker(type) {
  const [label, tone = 'dim'] = NOTIF_KICKER[type] || ['Note']
  return { label, tone }
}
