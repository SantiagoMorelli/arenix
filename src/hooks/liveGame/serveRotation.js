// Pure helpers for serve-rotation logic — no React, no side-effects.

/**
 * Return the player-id array for a team, ordered by firstServerIdx rotation.
 */
export function teamPlayerIds(team) {
  if (!team) return [];
  if (team.players && team.players.length > 0) return team.players;
  return [team.player1, team.player2].filter(Boolean);
}

export function teamPlayersOrdered(pIds, firstServerIdx) {
  if (pIds.length === 0) return [null, null];
  if (firstServerIdx === 0) return pIds;
  return [...pIds.slice(firstServerIdx), ...pIds.slice(0, firstServerIdx)];
}

/**
 * Build the interleaved serve-rotation slot array from the two ordered
 * player-id lists.  Falls back to a single placeholder slot when both are
 * empty so callers never get a zero-length array.
 *
 * @param {string[]} o1  Team-1 ordered player ids
 * @param {string[]} o2  Team-2 ordered player ids
 * @returns {{ team: 1|2, playerId: string|null }[]}
 */
export function buildServeRotation(o1, o2) {
  const maxLen = Math.max(o1.length, o2.length, 1);
  const slots = [];
  for (let i = 0; i < maxLen; i++) {
    if (i < o1.length) slots.push({ team: 1, playerId: o1[i] });
    if (i < o2.length) slots.push({ team: 2, playerId: o2[i] });
  }
  return slots.length > 0 ? slots : [{ team: 1, playerId: null }, { team: 2, playerId: null }];
}

/**
 * Index of the rotation slot where `playerId` of `team` serves, or -1.
 */
export function findServerSlot(rotation, team, playerId) {
  return rotation.findIndex(r => r.team === team && r.playerId === playerId);
}

/**
 * Log entry the referee leaves when they correct who is serving. It has no
 * `team`, `setNum`, `serverPlayerId` or `timestamp`, like a set separator, so
 * stats, ELO and exports that read point entries never count it as a point
 * or a serve. Points already played are not touched.
 */
export function buildServeCorrectionEntry({ id, team, fromPlayerId, toPlayerId, toName }) {
  return {
    id,
    at: Date.now(),
    msg: `Serve changed to ${toName || "?"}`,
    sideChange: false,
    serveCorrection: { team, fromPlayerId: fromPlayerId ?? null, toPlayerId },
  };
}

/**
 * Streak the scoring team reaches with this point: 1 + its points in a row at
 * the end of the log. A serve correction in between doesn't break the run.
 */
export function streakWith(log, teamNum) {
  let streak = 1;
  for (let i = log.length - 1; i >= 0; i--) {
    if (log[i].serveCorrection) continue;
    if (log[i].team === teamNum) streak++; else break;
  }
  return streak;
}
