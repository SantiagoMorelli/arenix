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

// ── Match-structure log entries (best of 3, resume on another phone) ────────
// Like a serve correction, these have no `team`, `setNum`, `serverPlayerId`
// or `timestamp`, so stats, ELO and exports never read them as points. They
// record how the match was set up and where each set starts and ends, so the
// whole state of a match in progress can be rebuilt from the log alone
// (lib/liveResume.js), e.g. to resume it on another phone.

/** First entry of a live match: serve orders, who serves, sides, sets. */
export function buildMatchStartEntry({ id, t1ServeOrder, t2ServeOrder, serveIndex, side, rotateOnFirstPoint, setsPerMatch, pointsToWin }) {
  return {
    id,
    at: Date.now(),
    msg: "Match started",
    sideChange: false,
    matchStart: {
      t1ServeOrder: [...(t1ServeOrder || [])],
      t2ServeOrder: [...(t2ServeOrder || [])],
      serveIndex,
      side: { ...side },
      rotateOnFirstPoint: !!rotateOnFirstPoint,
      setsPerMatch,
      pointsToWin,
    },
  };
}

/** A set just ended (the match may be over or go on). */
export function buildSetEndEntry({ id, setNum, winner, s1, s2 }) {
  return {
    id,
    at: Date.now(),
    msg: `Set ${setNum} · ${Math.max(s1, s2)}–${Math.min(s1, s2)}`,
    sideChange: false,
    setEnd: { setNum, winner, s1, s2 },
  };
}

/** The referee started the next set after the break. */
export function buildSetStartEntry({ id, setNum, serveIndex, serveTeam, side, pointsToWin }) {
  return {
    id,
    at: Date.now(),
    msg: `Set ${setNum} started`,
    sideChange: false,
    setStart: { setNum, serveIndex, serveTeam, side: { ...side }, pointsToWin },
  };
}

/** A one-set match was turned into best of 3 after its first set. */
export function buildFormatChangeEntry({ id, setsPerMatch }) {
  return {
    id,
    at: Date.now(),
    msg: `Best of ${setsPerMatch}`,
    sideChange: false,
    formatChange: { setsPerMatch },
  };
}

/** True for the match-structure entries above. */
export function isStructureEntry(entry) {
  return !!(entry && (entry.matchStart || entry.setStart || entry.setEnd || entry.formatChange || entry.orderChange));
}

/**
 * Points between side switches: every 7 in a set to 21, every 5 in a set to
 * 15 (the deciding set), as in the FIVB beach rules.
 */
export function switchEveryFor(pointsToWin) {
  return pointsToWin <= 15 ? 5 : 7;
}

/**
 * Who serves first in the next set, before the referee changes it. Set 2:
 * the team that did not serve first in set 1 (the toss loser chooses, and
 * nearly always takes the serve). The deciding set has a new toss, so there
 * is no default there: null.
 *
 * @param {object[]} log
 * @param {number} nextSetNum
 * @param {number} setsPerMatch
 * @returns {1|2|null}
 */
export function defaultServeTeamFor(log, nextSetNum, setsPerMatch) {
  if (setsPerMatch > 1 && nextSetNum >= setsPerMatch) return null;
  const prev = nextSetNum - 1;
  const first = (log || []).find(e => e && e.setNum === prev && e.serverTeam);
  if (!first) return null;
  return first.serverTeam === 1 ? 2 : 1;
}

/** Rotation slot where a team serves first in a set (its first player). */
export function firstSlotOf(rotation, team) {
  const idx = (rotation || []).findIndex(r => r.team === team);
  return idx >= 0 ? idx : 0;
}

/**
 * The referee fixed a team's serving order during the match (teams of 3 or
 * more). `serveIndex` is the rotation slot of the player serving now in the
 * new rotation, so the serve stays with them and the new order counts from
 * the next serve. Like the other structure entries it has no `team` key.
 */
export function buildOrderChangeEntry({ id, team, order, serveIndex }) {
  return {
    id,
    at: Date.now(),
    msg: "Serving order fixed",
    sideChange: false,
    orderChange: { team, order: [...order], serveIndex },
  };
}
