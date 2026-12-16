import { isDefaultTeamName } from './tournament.js'

/**
 * One rule for showing a team anywhere in the app.
 *
 * At the start of a tournament there's a draw and each player picks a
 * number: that number is their team ("Team 7"). So the number always shows,
 * as a small badge, to find yourself on the day; names are how people are
 * recognised afterwards.
 *
 *   Teams of 2  →  [7] Ade & Jackito         (names first)
 *   Teams of 3+ →  Team 7                    (too many names for one line)
 *                  Ade, Jackito, Mati        (players underneath, smaller)
 *
 * A name the admin chose ("Los Pibes") replaces the number: it goes under
 * the names of a pair, and on top of a bigger team.
 */

export function playerDisplayName(p) {
  return p?.displayName || p?.nickname || p?.name || 'Unknown'
}

/** The team's draw number from its app-made name ("Team 7" → 7), else null. */
export function teamNumber(team) {
  const m = /^team\s*(\d+)$/i.exec((team?.name || '').trim())
  return m ? Number(m[1]) : null
}

function teamPlayerIds(team) {
  if (team?.players?.length) return team.players
  return [team?.player1, team?.player2].filter(Boolean)
}

/**
 * describeTeam(team, players) → {
 *   number    draw number or null
 *   badge     what the small badge shows (the number), null when none
 *   title     the main line
 *   subtitle  the smaller line under it, or null
 *   names     the players' display names
 *   large     3 or more players
 *   text      one line for places with no room for two ("7 · Ade & Jackito",
 *             "Team 7")
 *   full      one line that also names a big team's players
 *             ("Team 7 · Ade, Jackito, Mati"), for history lists
 * }
 *
 * options.nameOf(playerId) → name, to use other names than the league's
 * (first names only, free-play guests).
 */
export function describeTeam(team, players = [], options = {}) {
  if (!team) {
    return { number: null, badge: null, title: 'TBD', subtitle: null, names: [], large: false, text: 'TBD', full: 'TBD' }
  }
  const list = players || []
  const { nameOf } = options
  // Without the league's players loaded there are no names to show.
  const names = nameOf
    ? teamPlayerIds(team).map(nameOf).filter(Boolean)
    : list.length
      ? teamPlayerIds(team).map(pid => playerDisplayName(list.find(p => p.id === pid)))
      : []
  const number = teamNumber(team)
  const custom = isDefaultTeamName(team.name) ? null : team.name.trim()
  const large = names.length >= 3
  const label = custom || team.name || (number != null ? `Team ${number}` : 'Team')

  if (large) {
    return {
      number,
      // "Team 7" already says the number.
      badge: null,
      title: label,
      subtitle: names.join(', '),
      names,
      large,
      text: label,
      full: `${label} · ${names.join(', ')}`,
    }
  }

  const pair = names.join(' & ')
  if (!pair) {
    return { number, badge: null, title: label, subtitle: null, names, large, text: label, full: label }
  }
  const text = custom ? `${pair} · ${custom}` : number != null ? `${number} · ${pair}` : pair
  return {
    number,
    badge: number,
    title: pair,
    subtitle: custom,
    names,
    large,
    text,
    full: text,
  }
}

/** describeTeam for an id in a team list. */
export function describeTeamById(teams, id, players = [], options = {}) {
  if (!id) return describeTeam(null)
  const team = (teams || []).find(t => t.id === id)
  return team ? describeTeam(team, players, options) : { ...describeTeam(null), title: '?', text: '?', full: '?' }
}

/** Shortest one-line form, for charts, logs and dialogs. */
export function teamText(teams, id, players = [], options = {}) {
  return describeTeamById(teams, id, players, options).text
}
