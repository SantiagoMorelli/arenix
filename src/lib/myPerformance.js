/**
 * The player the "Your performance" notice opens in a closed tournament:
 * the signed-in user's league player, only when they played in it (on one
 * of its teams). Null otherwise, and while the tournament is still open.
 */
export function myPerformancePlayer(tournament, myPlayerId) {
  if (!tournament || !myPlayerId) return null
  if (tournament.status !== 'completed') return null
  const played = (tournament.teams || []).some(t => (t.players || []).includes(myPlayerId))
  return played ? myPlayerId : null
}
