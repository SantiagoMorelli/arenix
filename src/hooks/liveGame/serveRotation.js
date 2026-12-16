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
export function buildServeCorrectionEntry({ id, team, fromTeam, fromPlayerId, toPlayerId, toName }) {
  return {
    id,
    at: Date.now(),
    msg: `Serve changed to ${toName || "?"}`,
    sideChange: false,
    serveCorrection: {
      team,
      fromTeam: fromTeam ?? team,
      fromPlayerId: fromPlayerId ?? null,
      toPlayerId,
    },
  };
}

/**
 * True while no point has been played in the current set (0–0). Only then
 * may the referee hand the serve to the other team, to fix which team starts
 * the set. After the first point the serve can only move inside the team
 * that is serving.
 */
export function isSetUnplayed(score1, score2) {
  return (score1 || 0) === 0 && (score2 || 0) === 0;
}

/**
 * Players the referee can pick in "Change server": the serving team's players,
 * or, before the first point of the set, the players of both teams.
 * `teamOrder` says which team's players come first (e.g. left side first).
 * Placeholder slots without a player are left out.
 *
 * @param {{ team: 1|2, playerId: string|null }[]} rotation
 * @param {1|2} servingTeam
 * @param {boolean} setUnplayed
 * @param {(1|2)[]} [teamOrder]
 * @returns {{ team: 1|2, playerId: string }[]}
 */
export function changeServerRoster(rotation, servingTeam, setUnplayed, teamOrder = [1, 2]) {
  const teams = setUnplayed ? teamOrder : [servingTeam];
  return teams.flatMap(t => (rotation || []).filter(r => r.team === t && r.playerId));
}

/**
 * The other side of the court for both teams: { t1: "left", t2: "right" }
 * becomes { t1: "right", t2: "left" }.
 */
export function swapSides(side) {
  const flip = (s) => (s === "left" ? "right" : "left");
  return { t1: flip(side.t1), t2: flip(side.t2) };
}

/**
 * Log entry the referee leaves when they switch which team shows on each side
 * of the scoreboard. Like a serve correction, it has no `team`, `setNum`,
 * `serverPlayerId` or `timestamp`, so it is never read as a point or a serve.
 */
export function buildSideSwitchEntry({ id, from, to }) {
  return {
    id,
    at: Date.now(),
    msg: "Sides switched",
    sideChange: false,
    sideSwitch: { from: { ...from }, to: { ...to } },
  };
}

/**
 * True for a referee's correction in the log (serve change or side switch):
 * not a point and not a set separator.
 */
export function isRefereeCorrection(entry) {
  return !!(entry && (entry.serveCorrection || entry.sideSwitch));
}

/**
 * Streak the scoring team reaches with this point: 1 + its points in a row at
 * the end of the log. A referee correction in between doesn't break the run.
 */
export function streakWith(log, teamNum) {
  let streak = 1;
  for (let i = log.length - 1; i >= 0; i--) {
    if (isRefereeCorrection(log[i])) continue;
    if (log[i].team === teamNum) streak++; else break;
  }
  return streak;
}

/**
 * A team's players in their fixed serving order (the order set at match
 * start). The list never reorders during the match; the scoreboard only
 * moves the server and "next" markers along it. Placeholder slots without
 * a player are left out.
 *
 * @param {{ team: 1|2, playerId: string|null }[]} rotation
 * @param {1|2} teamNum
 * @returns {string[]}
 */
export function teamServeOrder(rotation, teamNum) {
  return (rotation || [])
    .filter(r => r.team === teamNum && r.playerId)
    .map(r => r.playerId);
}
