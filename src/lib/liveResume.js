// Rebuild a live match in progress from its point log, so another phone can
// resume it without the QR hand-off. Pure: no React, no storage.
//
// Works only for logs that start with a `matchStart` entry (matches started
// after best of 3 landed); for older logs it returns null and the referee
// uses the QR hand-off as before.

import {
  buildServeRotation, findServerSlot, switchEveryFor, swapSides,
  defaultServeTeamFor,
} from "../hooks/liveGame/serveRotation";

const isPoint = (e) => !!(e && e.team && e.setNum && typeof e.t1 === "number" && typeof e.t2 === "number");

const setsToWinOf = (n) => Math.ceil((n || 1) / 2);

/**
 * @param {object[]} log  the match's point log (matches.log)
 * @returns {null | {
 *   t1ServeOrder: string[], t2ServeOrder: string[], rotateOnFirstPoint: boolean,
 *   setsPerMatch: number, score1: number, score2: number, serveIndex: number,
 *   side: {t1:string,t2:string}, points: number, sets: object[],
 *   winner: 1|2|null, pointsToWin: number,
 *   betweenSets: null | { nextSetNum: number, startedAt: number },
 *   pauseServeTeam: 1|2|null, log: object[], currentSetNum: number,
 *   serverTeam: 1|2|null, serverPlayerId: string|null, updatedAt: number|null,
 * }}
 */
export function rebuildLiveState(log) {
  const entries = Array.isArray(log) ? log.filter(Boolean) : [];
  const start = entries.find(e => e.matchStart)?.matchStart;
  if (!start) return null;

  const orders = { 1: [...(start.t1ServeOrder || [])], 2: [...(start.t2ServeOrder || [])] };
  let rotation = buildServeRotation(orders[1], orders[2]);
  const st = {
    setsPerMatch: start.setsPerMatch || 1,
    pointsToWin: start.pointsToWin || 21,
    serveIndex: start.serveIndex || 0,
    side: { ...(start.side || { t1: "left", t2: "right" }) },
    score1: 0, score2: 0, points: 0,
    sets: [],
    winner: null,
    betweenSets: null,
    pauseServeTeam: null,
    currentSetNum: 1,
  };
  let updatedAt = null;
  const stamp = (e) => { const t = e.timestamp || e.at; if (t) updatedAt = t; };

  for (const e of entries) {
    stamp(e);
    if (e.matchStart) continue;
    if (e.formatChange) {
      st.setsPerMatch = e.formatChange.setsPerMatch || st.setsPerMatch;
      // "Play best of 3 instead": the finished one-set match reopens at the break.
      const need = setsToWinOf(st.setsPerMatch);
      const w1 = st.sets.filter(x => x.winner === 1).length;
      const w2 = st.sets.filter(x => x.winner === 2).length;
      if (st.winner && w1 < need && w2 < need) {
        st.winner = null;
        st.betweenSets = { nextSetNum: st.sets.length + 1, startedAt: e.at || Date.now() };
      } else if (!st.winner && (w1 >= need || w2 >= need)) {
        // "Finish with 1 set": the break closes and set 1 decides the match.
        st.winner = w1 >= need ? 1 : 2;
        st.betweenSets = null;
        st.pauseServeTeam = null;
      }
      continue;
    }
    if (e.setStart) {
      const s = e.setStart;
      st.currentSetNum = s.setNum;
      st.score1 = 0; st.score2 = 0; st.points = 0;
      st.serveIndex = typeof s.serveIndex === "number" ? s.serveIndex : st.serveIndex;
      if (s.side) st.side = { ...s.side };
      if (s.pointsToWin) st.pointsToWin = s.pointsToWin;
      st.betweenSets = null; st.pauseServeTeam = null;
      continue;
    }
    if (e.setEnd) {
      const s = e.setEnd;
      if (!st.sets.some(x => x.setNum === s.setNum)) {
        st.sets.push({ winner: s.winner, s1: s.s1, s2: s.s2, setNum: s.setNum });
      }
      const w1 = st.sets.filter(x => x.winner === 1).length;
      const w2 = st.sets.filter(x => x.winner === 2).length;
      const need = setsToWinOf(st.setsPerMatch);
      if (w1 >= need) st.winner = 1;
      else if (w2 >= need) st.winner = 2;
      else {
        st.winner = null;
        st.betweenSets = { nextSetNum: s.setNum + 1, startedAt: e.at || Date.now() };
      }
      continue;
    }
    if (e.orderChange) {
      const { team, order, serveIndex } = e.orderChange;
      if ((team === 1 || team === 2) && Array.isArray(order) && order.length) {
        orders[team] = [...order];
        rotation = buildServeRotation(orders[1], orders[2]);
        if (typeof serveIndex === "number") st.serveIndex = serveIndex;
      }
      continue;
    }
    if (e.serveCorrection) {
      const idx = findServerSlot(rotation, e.serveCorrection.team, e.serveCorrection.toPlayerId);
      if (idx >= 0) st.serveIndex = idx;
      continue;
    }
    if (e.sideSwitch) { if (e.sideSwitch.to) st.side = { ...e.sideSwitch.to }; continue; }
    if (isPoint(e)) {
      st.currentSetNum = e.setNum;
      st.score1 = e.t1; st.score2 = e.t2;
      st.points = e.pointNum || (e.t1 + e.t2);
      if (e.nextServerTeam) {
        const idx = findServerSlot(rotation, e.nextServerTeam, e.nextServerPlayerId);
        if (idx >= 0) st.serveIndex = idx;
      }
      if (e.sideAfter) st.side = { ...e.sideAfter };
      else {
        const setOver = (e.t1 >= st.pointsToWin || e.t2 >= st.pointsToWin) && Math.abs(e.t1 - e.t2) >= 2;
        if (!setOver && st.points % switchEveryFor(st.pointsToWin) === 0) st.side = swapSides(st.side);
      }
    }
  }

  // Sets were stored with setNum to dedupe; the live engine keeps { winner, s1, s2 }.
  const sets = st.sets.map(({ winner, s1, s2 }) => ({ winner, s1, s2 }));
  if (st.betweenSets) {
    // The break shows the finished set; scores restart at 0-0 for the next one.
    st.score1 = 0; st.score2 = 0; st.points = 0;
    st.pauseServeTeam = defaultServeTeamFor(entries, st.betweenSets.nextSetNum, st.setsPerMatch);
  }
  if (st.winner) {
    // Finished screen shows the last set's final score.
    const last = sets[sets.length - 1];
    if (last) { st.score1 = last.s1; st.score2 = last.s2; }
  }
  const server = rotation[st.serveIndex % rotation.length] || {};

  return {
    t1ServeOrder: [...orders[1]],
    t2ServeOrder: [...orders[2]],
    rotateOnFirstPoint: !!start.rotateOnFirstPoint,
    setsPerMatch: st.setsPerMatch,
    score1: st.score1, score2: st.score2,
    serveIndex: st.serveIndex,
    side: st.side,
    points: st.points,
    sets,
    winner: st.winner,
    pointsToWin: st.pointsToWin,
    betweenSets: st.betweenSets,
    pauseServeTeam: st.pauseServeTeam,
    log: entries,
    currentSetNum: st.betweenSets ? st.betweenSets.nextSetNum : st.currentSetNum,
    serverTeam: server.team ?? null,
    serverPlayerId: server.playerId ?? null,
    updatedAt,
  };
}

/** True when the log has points but can't be rebuilt (match started before resume existed). */
export function hasUnrebuildablePoints(log) {
  const entries = Array.isArray(log) ? log : [];
  return !entries.some(e => e && e.matchStart) && entries.some(isPoint);
}

/**
 * The saved-game shape useLiveGame restores from localStorage, built from a
 * rebuilt state, so "Resume here" opens the match exactly where it is.
 */
export function toSavedGame(rebuilt, { matchId, team1Id, team2Id, tournamentSets = 1 }) {
  return {
    matchId,
    team1Id,
    team2Id,
    gameStarted: true,
    t1FirstServer: 0,
    t2FirstServer: 0,
    t1InitialSide: rebuilt.side?.t1 ?? 'left',
    rotateOnFirstPoint: rebuilt.rotateOnFirstPoint,
    t1ServeOrder: rebuilt.t1ServeOrder,
    t2ServeOrder: rebuilt.t2ServeOrder,
    score1: rebuilt.score1,
    score2: rebuilt.score2,
    serveIndex: rebuilt.serveIndex,
    side: rebuilt.side,
    points: rebuilt.points,
    log: rebuilt.log,
    sets: rebuilt.sets,
    winner: rebuilt.winner,
    pointsToWin: rebuilt.pointsToWin,
    betweenSets: rebuilt.betweenSets,
    pauseServeTeam: rebuilt.pauseServeTeam,
    setsOverride: rebuilt.setsPerMatch === tournamentSets ? null : rebuilt.setsPerMatch,
    history: [],
  }
}
