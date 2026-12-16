/**
 * Players to offer as clip tags, as [{ id, name }].
 * tournament.teams[].players holds league player ids; leaguePlayers the league's players.
 */
const label = (p) => p.displayName || p.nickname || p.name

export function playersOfTeams(tournament, leaguePlayers = [], teamIds = null) {
  const byId = new Map(leaguePlayers.map(p => [p.id, p]))
  const teams = (tournament?.teams || []).filter(t => !teamIds || teamIds.includes(t.id))
  const seen = new Set()
  const out = []
  for (const t of teams) {
    for (const pid of t.players || []) {
      const p = byId.get(pid)
      if (!p || seen.has(pid)) continue
      seen.add(pid)
      out.push({ id: pid, name: label(p) })
    }
  }
  return out
}

/** The players of one match, team 1 first. */
export function playersOfMatch(tournament, leaguePlayers, match) {
  return [match?.team1, match?.team2].filter(Boolean).flatMap(id => playersOfTeams(tournament, leaguePlayers, [id]))
}
