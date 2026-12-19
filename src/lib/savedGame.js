/**
 * The phone keeps one live match in localStorage (SAVE_KEY). These helpers
 * say whether that saved game belongs to the match being opened, so a saved
 * match is never loaded into a different one.
 */

/** Same two teams, in either order. */
function sameTeams(saved, match) {
  const a = [saved?.team1Id, saved?.team2Id]
  const b = [match?.team1, match?.team2]
  if (!a[0] || !a[1] || !b[0] || !b[1]) return false
  return (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0])
}

/** True when the saved game is this match's: its id and its two teams. */
export function savedGameFits(saved, match) {
  return !!saved && !!match && saved.matchId === match.id && sameTeams(saved, match)
}

/**
 * What the saved game is, seen from the match with id `matchId`:
 *   { kind: 'none' }                  nothing saved
 *   { kind: 'this' }                  it's this match's
 *   { kind: 'other', match }          another unplayed match of this tournament
 *   { kind: 'broken' }                it doesn't line up with any match here
 */
export function classifySavedGame(saved, matchId, matches = []) {
  if (!saved) return { kind: 'none' }
  const here = matches.find(m => m && m.id === matchId)
  if (here && savedGameFits(saved, here)) return { kind: 'this' }
  const other = matches.find(m => m && m.id === saved.matchId && m.id !== matchId)
  if (other && !other.played && savedGameFits(saved, other)) return { kind: 'other', match: other }
  return { kind: 'broken' }
}
