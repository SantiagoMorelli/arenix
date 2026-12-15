import { roundLabel } from './tournament'

/**
 * The signed-in player's next unplayed match in this tournament, in the same
 * order as the Matches tab (groups, round robin, then knockout). Returns
 * { match, label } or null.
 */
export function findMyNextMatch(tournament, myTeamId) {
  if (!tournament || !myTeamId) return null
  const candidates = [
    ...(tournament.groups || []).flatMap(g => (g.matches || []).map(m => ({ match: m, label: g.name }))),
    ...((tournament.groups || []).length ? [] : (tournament.matches || []).map((m, i) => ({ match: m, label: `Match ${i + 1}` }))),
    ...(tournament.knockout?.rounds || []).flatMap(r => (r.matches || []).map(m => ({ match: m, label: roundLabel(r.id) }))),
  ]
  return candidates.find(({ match: m }) =>
    !m.played && m.team1 && m.team2 && (m.team1 === myTeamId || m.team2 === myTeamId)
  ) || null
}
