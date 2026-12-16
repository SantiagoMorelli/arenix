/**
 * handoffLog — pure helpers for keeping a match's point log whole when the
 * match moves to another phone with the QR hand-off.
 *
 * The QR only carries the score, so the point log travels through
 * `matches.log` in Supabase:
 *   - The phone that is scoring keeps a backup of its own log there.
 *   - A phone that takes over by QR starts with an empty log. Everything in
 *     the server log that it did not write itself is the earlier part of the
 *     match ("prior"), and goes in front of its own points.
 *
 * Every log entry carries a unique `id` (uid()), so the earlier part can be
 * told apart from the importer's own entries — including entries it later
 * undid — by remembering every id the importer has ever created.
 */

const idsOf = (log) => new Set((log || []).map(e => e?.id).filter(Boolean))

/**
 * The earlier part of the match, taken from the server log: every entry the
 * importer did not create itself (ownIds holds every id it has ever had in its
 * local log, undone ones included, so undone points don't come back).
 */
export function priorFromRemote(remoteLog, ownIds = []) {
  if (!Array.isArray(remoteLog)) return []
  const own = new Set(ownIds)
  return remoteLog.filter(e => e && !own.has(e.id))
}

/** Earlier part first, then this phone's own log, with no entry twice. */
export function mergeHandoffLog(priorLog, localLog) {
  const local = Array.isArray(localLog) ? localLog : []
  const localIds = idsOf(local)
  const prior = (Array.isArray(priorLog) ? priorLog : []).filter(e => e && !localIds.has(e.id))
  return [...prior, ...local]
}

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
 * Log to save when a phone adds the points it kept (the part scored before a
 * hand-off) to a finished match: the phone's log first, then whatever the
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
