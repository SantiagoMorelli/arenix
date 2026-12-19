import { useState, useEffect, useRef, useMemo } from "react";
import { uid } from "../../lib/utils";
import { POINT_TYPES } from "./pointTypes";
import {
  buildServeRotation, findServerSlot, buildServeCorrectionEntry, streakWith,
  swapSides, buildSideSwitchEntry, isSetUnplayed, changeServerRoster,
  buildMatchStartEntry, buildSetEndEntry, buildSetStartEntry, buildFormatChangeEntry,
  switchEveryFor, defaultServeTeamFor, firstSlotOf,
} from "./serveRotation";

/**
 * useLiveGameScoring
 *
 * Owns all in-game state: scores, serve index, side, points played, event log,
 * completed sets, match winner, points-to-win threshold, and all pending-dialog
 * flags (side-change, point-type picker, player picker, end-match).
 *
 * Key design decisions:
 *   - serveRotation + currentServer are memoized (useMemo) on their true inputs
 *     so they are only recomputed when serve configuration actually changes.
 *   - onBeforeApply(snapshot) is called synchronously before any state mutation
 *     so the composer can push the snapshot to undo history.
 *   - getRotationInputs() is a stable callback (useCallback / plain ref) supplied
 *     by the composer; it returns { o1, o2 } (the resolved serve-order arrays).
 *     This avoids the scoring hook subscribing to setup state directly.
 *   - tName / playerName are stable callbacks supplied by the composer.
 *
 * @param {{
 *   initialPointsToWin?: number,
 *   setsPerMatch?: number,
 *   informalMode?: boolean,
 *   getInformalSets: () => number,
 *   getRotationInputs: () => { o1: string[], o2: string[] },
 *   tName: (teamId: string) => string,
 *   team1Id: string,
 *   team2Id: string,
 *   onBeforeApply?: (snapshot: object) => void,
 * }} opts
 */
export function useLiveGameScoring({
  initialPointsToWin = 21,
  setsPerMatch = 1,
  informalMode = false,
  getInformalSets,
  getRotationInputs,
  tName,
  team1Id,
  team2Id,
  rotateOnFirstPoint = false,
  onBeforeApply,
  scoringLevel = 3,
}) {
  // ── Core in-game state ─────────────────────────────────────────────────────
  const [score1, setScore1]           = useState(0);
  const [score2, setScore2]           = useState(0);
  const [serveIndex, setServeIndex]   = useState(0);
  const [side, setSide]               = useState({ t1: "left", t2: "right" });
  const [points, setPoints]           = useState(0);
  const [log, setLog]                 = useState([]);
  const [sets, setSets]               = useState([]);
  const [winner, setWinner]           = useState(null);
  const [pointsToWin, setPointsToWin] = useState(initialPointsToWin);
  const [lastScoringTeam, setLastScoringTeam] = useState(null);

  // ── Best of 3 ──────────────────────────────────────────────────────────────
  // betweenSets: the break after a set that doesn't end the match
  //   ({ nextSetNum, startedAt }), null while a set is being played.
  // pauseServeTeam: who will serve first in the next set (the referee can
  //   change it during the break; null = still to pick, deciding set).
  // setsOverride: sets for this match when the referee changed it (setup, or
  //   "Play best of 3 instead"); null = the tournament's / free play's value.
  const [betweenSets, setBetweenSets]       = useState(null);
  const [pauseServeTeam, setPauseServeTeam] = useState(null);
  const [setsOverride, setSetsOverride]     = useState(null);

  const matchSets = setsOverride ?? (informalMode ? getInformalSets() : setsPerMatch);
  const switchEvery = switchEveryFor(pointsToWin);

  // ── Pending-dialog flags ───────────────────────────────────────────────────
  const [pendingSideChange, setPendingSideChange]     = useState(null);
  const [pendingPoint, setPendingPoint]               = useState(null);
  const [pendingErrorSubtype, setPendingErrorSubtype] = useState(null);
  const [pendingPlayerSelect, setPendingPlayerSelect] = useState(null);
  const [pendingEnd, setPendingEnd]                   = useState(false);
  // Bumped when End match is confirmed with no points (the match is
  // cancelled), so the page can tell that apart from "Keep scoring".
  const [cancelledCount, setCancelledCount]           = useState(0);

  // ── Log scroll ref ─────────────────────────────────────────────────────────
  const logRef = useRef(null);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [log]);

  // ── Serve rotation (memoized) ──────────────────────────────────────────────
  // getRotationInputs() is a stable getter; we also depend on serveIndex so
  // currentServer updates when the index advances.
  const { o1: _o1, o2: _o2 } = getRotationInputs();

  // We stringify to get value-level equality for the array contents.
  const o1Key = JSON.stringify(_o1);
  const o2Key = JSON.stringify(_o2);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const serveRotation = useMemo(() => buildServeRotation(_o1, _o2), [o1Key, o2Key]);

  const currentServer = useMemo(
    () => serveRotation[serveIndex % serveRotation.length],
    [serveRotation, serveIndex],
  );

  // ── Snapshot (for undo + auto-save) ───────────────────────────────────────
  const snapshot = () => ({
    score1, score2, serveIndex, side: { ...side }, points,
    log: [...log], sets: [...sets],
    pointsToWin, betweenSets, pauseServeTeam, setsOverride,
  });

  // ── applySnapshot (used by undo + restore) ─────────────────────────────────
  const applySnapshot = (snap) => {
    setScore1(snap.score1);
    setScore2(snap.score2);
    setServeIndex(snap.serveIndex);
    setSide(snap.side);
    setPoints(snap.points);
    setLog(snap.log);
    if (snap.sets !== undefined) setSets(snap.sets);
    if (snap.winner !== undefined) setWinner(snap.winner);
    if (snap.pointsToWin !== undefined) setPointsToWin(snap.pointsToWin);
    setBetweenSets(snap.betweenSets ?? null);
    setPauseServeTeam(snap.pauseServeTeam ?? null);
    if (snap.setsOverride !== undefined) setSetsOverride(snap.setsOverride);
    // Reset undo: clear winner when restoring a mid-game state
    if (snap.winner === undefined) setWinner(null);
    setLastScoringTeam(null);
  };

  // ── applyPoint (internal) ──────────────────────────────────────────────────
  const applyPoint = ({ newS1, newS2, newPoints, newServeIndex, newSide, logEntry }) => {
    // Notify undo hook before we mutate anything.
    if (onBeforeApply) onBeforeApply(snapshot());

    setScore1(newS1);
    setScore2(newS2);
    setServeIndex(newServeIndex);
    setSide(newSide);
    setPoints(newPoints);
    setLog(prev => [...prev, logEntry]);

    setLastScoringTeam(logEntry.team);

    const isWin = (s, opp) => s >= pointsToWin && s - opp >= 2;
    if (isWin(newS1, newS2)) endSet(1, newS1, newS2, logEntry);
    else if (isWin(newS2, newS1)) endSet(2, newS1, newS2, logEntry);
  };

  // ── endSet ─────────────────────────────────────────────────────────────────
  // Records the set (sets + a setEnd log entry). If the match goes on, the
  // scoreboard moves to the break between sets: score back to 0-0, the teams
  // stay on the side where they finished, and the next set's serve is
  // proposed (set 2: the team that did not serve first in set 1; the
  // deciding set is a new toss, so the referee picks). startNextSet() then
  // starts the set.
  const endSet = (winnerTeam, s1, s2, lastEntry) => {
    const newSets = [...sets, { winner: winnerTeam, s1, s2 }];
    setSets(newSets);
    setLog(prev => [...prev, buildSetEndEntry({ id: uid(), setNum: newSets.length, winner: winnerTeam, s1, s2 })]);
    const t1Sets = newSets.filter(s => s.winner === 1).length;
    const t2Sets = newSets.filter(s => s.winner === 2).length;
    const setsToWin = Math.ceil(matchSets / 2);
    if (t1Sets >= setsToWin) { setWinner(1); return; }
    if (t2Sets >= setsToWin) { setWinner(2); return; }
    openBreak(newSets.length + 1, [...log, lastEntry], matchSets);
  };

  const openBreak = (nextSetNum, logSoFar, totalSets) => {
    setScore1(0); setScore2(0); setPoints(0);
    setBetweenSets({ nextSetNum, startedAt: Date.now() });
    setPauseServeTeam(defaultServeTeamFor(logSoFar, nextSetNum, totalSets));
  };

  // ── Break between sets ──────────────────────────────────────────────────────
  // Changes during the break are not undo steps: "Undo set point" goes back
  // to before the point that ended the set.
  const pauseSwitchSides = () => setSide(swapSides(side));

  const startNextSet = () => {
    if (!betweenSets || !pauseServeTeam) return;
    const setNum = betweenSets.nextSetNum;
    const idx = firstSlotOf(serveRotation, pauseServeTeam);
    const nextPointsToWin = matchSets > 1 && setNum >= matchSets ? 15 : initialPointsToWin;
    setServeIndex(idx);
    setPointsToWin(nextPointsToWin);
    setLog(prev => [...prev, buildSetStartEntry({
      id: uid(), setNum, serveIndex: idx, serveTeam: pauseServeTeam, side, pointsToWin: nextPointsToWin,
    })]);
    setBetweenSets(null);
    setPauseServeTeam(null);
    setLastScoringTeam(null);
  };

  // ── Play best of 3 instead ──────────────────────────────────────────────────
  // A one-set match whose set just ended, not saved yet, becomes best of 3:
  // set 1 counts and the break before set 2 opens.
  const canExtend = !!winner && matchSets === 1 && sets.length === 1;
  const extendToBestOf3 = () => {
    if (!canExtend) return;
    setSetsOverride(3);
    setWinner(null);
    setLog(prev => [...prev, buildFormatChangeEntry({ id: uid(), setsPerMatch: 3 })]);
    openBreak(2, log, 3);
  };

  // ── Finish with 1 set ──────────────────────────────────────────────────────
  // In the break before set 2 (1-0 in sets), the teams decide not to play on:
  // the match becomes a one-set match won by set 1's winner. "Play best of 3
  // instead" on the finished screen turns it back.
  const canFinishInOne = !!betweenSets && betweenSets.nextSetNum === 2 && sets.length === 1;
  const finishInOneSet = () => {
    if (!canFinishInOne) return;
    const first = sets[0];
    setSetsOverride(1);
    setBetweenSets(null);
    setPauseServeTeam(null);
    setScore1(first.s1); setScore2(first.s2);
    setLog(prev => [...prev, buildFormatChangeEntry({ id: uid(), setsPerMatch: 1 })]);
    setWinner(first.winner);
  };

  // ── First log entry of the match (lets another phone rebuild it) ───────────
  const logMatchStart = ({ t1ServeOrder, t2ServeOrder, serveIndex: si, side: sd, rotateOnFirstPoint: rot, setsPerMatch: spm }) => {
    setLog(prev => [...prev, buildMatchStartEntry({
      id: uid(), t1ServeOrder, t2ServeOrder, serveIndex: si, side: sd,
      rotateOnFirstPoint: rot, setsPerMatch: spm, pointsToWin: initialPointsToWin,
    })]);
  };

  // ── lastSlotFor ───────────────────────────────────────────────────────────
  // Returns the rotation-array index of the last slot a team actually served
  // from in the current set. Used by the non-first-serve branch so the forward
  // search starts from where the team left off, not from the global serveIndex
  // (which can be pointing at the other team's slot after a serve change).
  const lastSlotFor = (teamNum) => {
    const currentSetNum = sets.length + 1;
    for (let j = log.length - 1; j >= 0; j--) {
      const entry = log[j];
      if (entry.setNum === currentSetNum && entry.serverTeam === teamNum) {
        const idx = serveRotation.findIndex(
          r => r.team === teamNum && r.playerId === entry.serverPlayerId
        );
        if (idx >= 0) return idx;
        break;
      }
    }
    return serveIndex; // fallback (isFirstServe=false guarantees a log entry exists)
  };

  // ── getNextServer (prediction for UI) ──────────────────────────────────────
  const getNextServer = (teamNum) => {
    if (currentServer.team === teamNum) {
      return currentServer.playerId;
    }

    const rot = serveRotation;
    const currentSetNum = sets.length + 1;
    const hasServedInSet = log
      .filter(l => l.setNum === currentSetNum)
      .some(l => l.serverTeam === teamNum);
    const isFirstServe = !hasServedInSet;

    let newServeIndex = serveIndex;
    if (isFirstServe) {
      const firstSlot = rot.findIndex(r => r.team === teamNum);
      if (!rotateOnFirstPoint) {
        newServeIndex = firstSlot;
      } else {
        for (let i = 1; i <= rot.length; i++) {
          const candidate = (firstSlot + i) % rot.length;
          if (rot[candidate].team === teamNum) { newServeIndex = candidate; break; }
        }
      }
    } else {
      const searchFrom = lastSlotFor(teamNum);
      for (let i = 1; i <= rot.length; i++) {
        const candidate = (searchFrom + i) % rot.length;
        if (rot[candidate].team === teamNum) { newServeIndex = candidate; break; }
      }
    }
    return rot[newServeIndex]?.playerId;
  };

  // ── resolvePoint ───────────────────────────────────────────────────────────
  const resolvePoint = (teamNum, ptId, playerId = null, errorType = null) => {
    const newS1     = teamNum === 1 ? score1 + 1 : score1;
    const newS2     = teamNum === 2 ? score2 + 1 : score2;
    const newPoints = points + 1;

    // Advance serve index to next slot owned by the scoring team.
    let newServeIndex = serveIndex;
    if (currentServer.team !== teamNum) {
      const rot = serveRotation;
      const currentSetNum = sets.length + 1;
      const hasServedInSet = log
        .filter(l => l.setNum === currentSetNum)
        .some(l => l.serverTeam === teamNum);
      const isFirstServe = !hasServedInSet;

      if (isFirstServe) {
        const firstSlot = rot.findIndex(r => r.team === teamNum);
        if (!rotateOnFirstPoint) {
          newServeIndex = firstSlot;
        } else {
          for (let i = 1; i <= rot.length; i++) {
            const candidate = (firstSlot + i) % rot.length;
            if (rot[candidate].team === teamNum) { newServeIndex = candidate; break; }
          }
        }
      } else {
        const searchFrom = lastSlotFor(teamNum);
        for (let i = 1; i <= rot.length; i++) {
          const candidate = (searchFrom + i) % rot.length;
          if (rot[candidate].team === teamNum) { newServeIndex = candidate; break; }
        }
      }
    }

    const isWinNow = (s, opp) => s >= pointsToWin && s - opp >= 2;
    const endsSet = isWinNow(newS1, newS2) || isWinNow(newS2, newS1);
    // Every 7 points (every 5 in the set to 15). Not on the point that ends
    // the set: the teams stay where they finished, and the break decides.
    const isSideChange = newPoints % switchEvery === 0 && !endsSet;
    const newSide = isSideChange
      ? { t1: side.t1 === "left" ? "right" : "left", t2: side.t2 === "left" ? "right" : "left" }
      : side;

    const streak = streakWith(log, teamNum);

    const teamDisplayName = tName(teamNum === 1 ? team1Id : team2Id);

    let logEntry;
    if (ptId !== null) {
      // L3: full entry with type, server, side metadata.
      const rot       = serveRotation;
      const newServer = rot[newServeIndex % rot.length];
      const pt        = POINT_TYPES.find(p => p.id === ptId) || POINT_TYPES[4];
      logEntry = {
        id: uid(), timestamp: Date.now(),
        team: teamNum, t1: newS1, t2: newS2,
        setNum: sets.length + 1, pointNum: newPoints,
        pointType: ptId, pointTypeLabel: pt.label, pointTypeIcon: pt.icon,
        serverPlayerId: currentServer.playerId, serverTeam: currentServer.team,
        nextServerPlayerId: newServer.playerId, nextServerTeam: newServer.team,
        sideBeforePoint: { ...side }, sideAfter: { ...newSide }, sideChange: isSideChange, streak,
        scoringPlayerId: ptId !== "error" ? playerId : null,
        errorPlayerId:   ptId === "error" ? playerId : null,
        errorType:       ptId === "error" ? errorType : null,
        msg: pt.icon + " " + pt.label + " • " + teamDisplayName + " • " + newS1 + ":" + newS2,
      };
    } else {
      // L1/L2: minimal entry — strict subset of the L3 shape.
      // Server info is always recorded: it comes from game state automatically,
      // not from referee input, so it adds no burden at any level.
      const rot       = serveRotation;
      const newServer = rot[newServeIndex % rot.length];
      logEntry = {
        id: uid(), timestamp: Date.now(),
        team: teamNum, t1: newS1, t2: newS2,
        setNum: sets.length + 1, pointNum: newPoints,
        streak,
        serverPlayerId: currentServer.playerId, serverTeam: currentServer.team,
        nextServerPlayerId: newServer.playerId, nextServerTeam: newServer.team,
        sideAfter: { ...newSide },
        ...(playerId !== null ? { scoringPlayerId: playerId } : {}),
        msg: teamDisplayName + " • " + newS1 + ":" + newS2,
      };
    }

    const isWin = (s, opp) => s >= pointsToWin && s - opp >= 2;
    const setOver = isWin(newS1, newS2) || isWin(newS2, newS1);

    if (isSideChange && !setOver) {
      setPendingSideChange({ newS1, newS2, newPoints, newServeIndex, newSide, logEntry, setOver: false });
    } else {
      applyPoint({ newS1, newS2, newPoints, newServeIndex, newSide, logEntry, setOver });
    }
  };

  // ── Public point actions ───────────────────────────────────────────────────
  const addPoint = (teamNum) => {
    if (scoringLevel === 1) {
      // L1: commit immediately — no dialogs, no player attribution.
      resolvePoint(teamNum, null, null, null);
      return;
    }
    if (scoringLevel === 2) {
      // L2: skip point-type dialog, go straight to player picker.
      setPendingPlayerSelect({ teamNum, ptId: null });
      return;
    }
    // L3: current full dialog flow.
    setPendingPoint({ teamNum });
  };

  const confirmPointType = (ptId) => {
    if (!pendingPoint) return;
    const teamNum = pendingPoint.teamNum;
    setPendingPoint(null);
    if (ptId === "ace") {
      resolvePoint(teamNum, ptId, currentServer.playerId);
    } else if (ptId === "error") {
      setPendingErrorSubtype({ teamNum });
    } else {
      setPendingPlayerSelect({ teamNum, ptId });
    }
  };

  const confirmErrorSubtype = (subtypeId) => {
    if (!pendingErrorSubtype) return;
    const { teamNum } = pendingErrorSubtype;
    setPendingErrorSubtype(null);

    // Serve error: the erroring player is always the current server (the one
    // who just missed the serve). Auto-assign and skip the player-select dialog.
    if (subtypeId === "serve" && currentServer.playerId) {
      resolvePoint(teamNum, "error", currentServer.playerId, "serve");
      return;
    }

    setPendingPlayerSelect({ teamNum, ptId: "error", errorType: subtypeId });
  };

  const cancelErrorSubtype  = () => setPendingErrorSubtype(null);
  const cancelPlayerSelect  = () => setPendingPlayerSelect(null);

  const confirmPlayer = (playerId) => {
    if (!pendingPlayerSelect) return;
    const { teamNum, ptId, errorType = null } = pendingPlayerSelect;
    setPendingPlayerSelect(null);
    resolvePoint(teamNum, ptId, playerId, errorType);
  };

  const confirmSideChange = () => {
    if (!pendingSideChange) return;
    applyPoint(pendingSideChange);
    setPendingSideChange(null);
  };

  // ── changeServer ───────────────────────────────────────────────────────────
  // Referee correction: the wrong player is serving. Move the serve to another
  // player of the team that is serving now; the rotation carries on from that
  // player. Before the first point of a set (0–0) the referee can also hand
  // the serve to the other team, to fix which team starts the set: the team
  // that now receives gets its first serve of the set the usual way when it
  // wins a point. Points already played keep who actually served them.
  // Undo steps back over it like over a point.
  const changeServer = (playerId, toName) => {
    const allowed = changeServerRoster(serveRotation, currentServer.team, isSetUnplayed(score1, score2));
    const pick = allowed.find(r => r.playerId === playerId);
    if (!pick) return;
    const idx = findServerSlot(serveRotation, pick.team, playerId);
    if (idx < 0 || idx === serveIndex % serveRotation.length) return;
    if (onBeforeApply) onBeforeApply(snapshot());
    setServeIndex(idx);
    setLog(prev => [...prev, buildServeCorrectionEntry({
      id: uid(), team: pick.team, fromTeam: currentServer.team,
      fromPlayerId: currentServer.playerId, toPlayerId: playerId, toName,
    })]);
  };

  // ── switchSides ────────────────────────────────────────────────────────────
  // Referee correction: the teams are shown on the wrong side of the
  // scoreboard (match setup mix-up, or a side change they forgot to mark).
  // Swaps left/right for both teams. Score, serve, stats and ELO don't change,
  // and the every-7-points side change keeps counting as before.
  // Undo steps back over it like over a point.
  const switchSides = () => {
    if (onBeforeApply) onBeforeApply(snapshot());
    const newSide = swapSides(side);
    setSide(newSide);
    setLog(prev => [...prev, buildSideSwitchEntry({ id: uid(), from: side, to: newSide })]);
  };

  // ── End match actions ──────────────────────────────────────────────────────
  const requestEnd = () => setPendingEnd(true);
  const cancelEnd  = () => setPendingEnd(false);

  const confirmEnd = () => {
    setPendingEnd(false);
    if (score1 === 0 && score2 === 0 && sets.length === 0) {
      resetScoring();
      setCancelledCount(n => n + 1);
      return;
    }
    let finalSets = [...sets];
    if (score1 > 0 || score2 > 0) {
      const setWin = score1 > score2 ? 1 : score2 > score1 ? 2 : 1;
      finalSets = [...sets, { winner: setWin, s1: score1, s2: score2 }];
      setSets(finalSets);
    }
    const t1S = finalSets.filter(s => s.winner === 1).length;
    const t2S = finalSets.filter(s => s.winner === 2).length;
    const matchWinner = t1S > t2S ? 1 : t2S > t1S ? 2 : (score1 >= score2 ? 1 : 2);
    setWinner(matchWinner);
  };

  // ── Reset ──────────────────────────────────────────────────────────────────
  const resetScoring = () => {
    setScore1(0); setScore2(0); setServeIndex(0); setPoints(0);
    setSide({ t1: "left", t2: "right" }); setLog([]); setSets([]);
    setWinner(null); setPointsToWin(initialPointsToWin);
    setPendingSideChange(null); setPendingPoint(null);
    setPendingErrorSubtype(null);
    setPendingPlayerSelect(null); setPendingEnd(false);
    setLastScoringTeam(null);
    setBetweenSets(null); setPauseServeTeam(null); setSetsOverride(null);
  };

  // ── applySavedScoring: restore scoring fields from persisted snapshot ──────
  const applySavedScoring = (s) => {
    setScore1(s.score1); setScore2(s.score2);
    setServeIndex(s.serveIndex); setSide(s.side);
    setPoints(s.points); setLog(s.log); setSets(s.sets);
    setWinner(s.winner); setPointsToWin(s.pointsToWin);
    setBetweenSets(s.betweenSets ?? null);
    setPauseServeTeam(s.pauseServeTeam ?? null);
    setSetsOverride(s.setsOverride ?? null);
  };

  return {
    // State
    score1, score2, serveIndex, side, setSide, points,
    log, logRef, sets, winner, pointsToWin, setPointsToWin,
    lastScoringTeam,
    // Best of 3
    betweenSets, pauseServeTeam, setPauseServeTeam,
    setsOverride, setSetsOverride,
    matchSets, switchEvery, canExtend, canFinishInOne,
    // Derived
    serveRotation, currentServer,
    serverTeam: currentServer.team,
    POINT_TYPES,
    // Dialog flags
    pendingSideChange,
    pendingPoint, setPendingPoint,
    pendingErrorSubtype,
    pendingPlayerSelect,
    pendingEnd,
    cancelledCount,
    // Actions
    addPoint, confirmPointType, confirmErrorSubtype, cancelErrorSubtype,
    confirmPlayer, cancelPlayerSelect, confirmSideChange,
    requestEnd, confirmEnd, cancelEnd, getNextServer,
    changeServer, switchSides,
    pauseSwitchSides, startNextSet, extendToBestOf3, finishInOneSet, logMatchStart,
    appendLog: (entry) => setLog(prev => [...prev, entry]),
    // Internal helpers exposed for composer
    setServeIndex,
    resetScoring,
    applySavedScoring,
    snapshot,
    applySnapshot,
  };
}
