/**
 * handoffLog — pure helpers for points a phone kept for a match that was
 * finished on another phone (UnsavedPointsCard). Every log entry carries a
 * unique `id` (uid()), so the phone's points can be told apart from the ones
 * already on the server.
 */

const idsOf = (log) => new Set((log || []).map(e => e?.id).filter(Boolean))

/** Entries that score a point (set separators and corrections have no team). */
export const scoringEntries = (log) => (log || []).filter(e => e && e.team)

/**
 * Points a phone still holds for a finished match: scoring entries in the
 * phone's saved log that the server log doesn't have.
 */
export function missingPoints(savedLog, serverLog) {
  const have = idsOf(serverLog)
  return scoringEntries(savedLog).filter(e => !have.has(e.id))
}

/**
 * Log to save when a phone adds the points it kept to a finished match: the phone's log first, then whatever the
 * server log has that the phone's log doesn't.
 */
export function recoveryMerge(savedLog, serverLog) {
  const saved = Array.isArray(savedLog) ? savedLog : []
  const savedIds = idsOf(saved)
  const rest = (Array.isArray(serverLog) ? serverLog : []).filter(e => e && !savedIds.has(e.id))
  return [...saved, ...rest]
}

/**
 * Finished matches of a tournament that this phone's saved live game has
 * points for. Uses the saved matchId when the snapshot has one; older
 * snapshots only have the two teams, so those match on the team pair.
 *
 * @returns {{ match: object, missing: object[] }[]}
 */
export function findRecoverableMatches(snapshot, matches) {
  if (!snapshot || !snapshot.gameStarted) return []
  if (!scoringEntries(snapshot.log).length) return []
  const list = Array.isArray(matches) ? matches.filter(Boolean) : []

  const candidates = snapshot.matchId
    ? list.filter(m => m.id === snapshot.matchId)
    : list.filter(m =>
        (m.team1 === snapshot.team1Id && m.team2 === snapshot.team2Id) ||
        (m.team1 === snapshot.team2Id && m.team2 === snapshot.team1Id))

  return candidates
    .filter(m => m.played)
    .map(m => ({ match: m, missing: missingPoints(snapshot.log, m.log) }))
    .filter(r => r.missing.length > 0)
}
