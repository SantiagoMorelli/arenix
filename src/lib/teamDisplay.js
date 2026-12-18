import { isDefaultTeamName } from './tournament.js'

/**
 * One rule for showing a team anywhere in the app: by its players' names,
 * never by its draw number ("Team 7"), because in a league of friends people
 * know each other by name.
 *
 *   Teams of 2  →  Ade & Jackito
 *   Teams of 3+ →  Ade, Jackito, Mati          (first names)
 *                  Ade, Jackito +2             (when they don't fit one line)
 *
 * A name the admin chose ("Los Pibes") goes under the players' names.
 * Only when the players aren't loaded does the team's own name show.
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

/** First word of a name ("Laura Pérez" → "Laura"). */
function firstName(name) {
  return (name || '').trim().split(/\s+/)[0] || name
}

// About what fits one line of a list on a phone.
const LINE_CHARS = 22

/**
 * The players of a team of 3 or more on one line: all first names when they
 * fit, else the first two and how many more ("Laura, Santi +2").
 */
export function shortNames(names) {
  const first = names.map(firstName)
  const all = first.join(', ')
  if (first.length <= 2 || all.length <= LINE_CHARS) return all
  return `${first.slice(0, 2).join(', ')} +${first.length - 2}`
}

/**
 * describeTeam(team, players) → {
 *   number    draw number or null (kept for sorting; shown only when the
 *             viewer turns on team numbers, see withTeamNumber)
 *   badge     always null: the number is not shown as a badge
 *   title     the main line: the players' names
 *   subtitle  the admin's chosen name under it, or null
 *   names     the players' display names
 *   large     3 or more players
 *   text      one line for places with no room for two
 *             ("Ade & Jackito", "Ade & Jackito · Los Pibes")
 *   full      one line with every player's full name, for history lists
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

  if (!names.length) {
    return { number, badge: null, title: label, subtitle: null, names, large, text: label, full: label }
  }

  const title = large ? shortNames(names) : names.join(' & ')
  const allNames = large ? names.join(', ') : title
  return {
    number,
    badge: null,
    title,
    subtitle: custom,
    names,
    large,
    text: custom ? `${title} · ${custom}` : title,
    full: custom ? `${allNames} · ${custom}` : allNames,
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

/** "Team 4" for a describeTeam() result that has a draw number, else null. */
export function teamNumberLabel(d) {
  return d?.number != null ? `Team ${d.number}` : null
}

/**
 * A describeTeam() result with its draw number added to the line under the
 * names ("Team 4", or "Los Pibes · Team 4"), for viewers who turned team
 * numbers on. With show false, or no number, it comes back unchanged.
 */
export function withTeamNumber(d, show) {
  const label = show ? teamNumberLabel(d) : null
  if (!label || !d.names?.length) return d
  return { ...d, subtitle: d.subtitle ? `${d.subtitle} · ${label}` : label }
}
