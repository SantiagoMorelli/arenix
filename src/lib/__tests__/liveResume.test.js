import { describe, it, expect } from "vitest";
import { rebuildLiveState, hasUnrebuildablePoints, toSavedGame } from "../liveResume";
import {
  buildMatchStartEntry, buildSetEndEntry, buildSetStartEntry, buildFormatChangeEntry,
  buildServeCorrectionEntry, buildSideSwitchEntry, switchEveryFor, defaultServeTeamFor, buildOrderChangeEntry,
  isStructureEntry, firstSlotOf, buildServeRotation,
} from "../../hooks/liveGame/serveRotation";

// Minimal point entry, as the scoring hook writes it (L1 shape + sideAfter).
let n = 0;
const point = ({ team, t1, t2, setNum, pointNum, serverTeam, serverPlayerId, nextServerTeam, nextServerPlayerId, sideAfter }) => ({
  id: `p${++n}`, timestamp: 1000 + n, team, t1, t2, setNum, pointNum,
  serverTeam, serverPlayerId, nextServerTeam, nextServerPlayerId,
  ...(sideAfter ? { sideAfter } : {}), msg: "",
});

const start = (extra = {}) => buildMatchStartEntry({
  id: "s", t1ServeOrder: ["a1", "a2"], t2ServeOrder: ["b1", "b2"],
  serveIndex: 0, side: { t1: "left", t2: "right" }, rotateOnFirstPoint: false,
  setsPerMatch: 3, pointsToWin: 21, ...extra,
});

describe("structure entries", () => {
  it("are never read as points or serves", () => {
    for (const e of [
      start(),
      buildSetEndEntry({ id: "e", setNum: 1, winner: 1, s1: 21, s2: 18 }),
      buildSetStartEntry({ id: "t", setNum: 2, serveIndex: 1, serveTeam: 2, side: { t1: "left", t2: "right" }, pointsToWin: 21 }),
      buildFormatChangeEntry({ id: "f", setsPerMatch: 3 }),
    ]) {
      expect(e.team).toBeUndefined();
      expect(e.setNum).toBeUndefined();
      expect(e.serverPlayerId).toBeUndefined();
      expect(e.timestamp).toBeUndefined();
      expect(isStructureEntry(e)).toBe(true);
    }
  });
  it("set end reads winner score first", () => {
    expect(buildSetEndEntry({ id: "e", setNum: 2, winner: 2, s1: 19, s2: 21 }).msg).toBe("Set 2 · 21–19");
  });
});

describe("switchEveryFor", () => {
  it("is 7 in a set to 21 and 5 in a set to 15", () => {
    expect(switchEveryFor(21)).toBe(7);
    expect(switchEveryFor(15)).toBe(5);
  });
});

describe("defaultServeTeamFor", () => {
  const log = [point({ team: 1, t1: 1, t2: 0, setNum: 1, pointNum: 1, serverTeam: 2 })];
  it("set 2: the team that did not serve first in set 1", () => {
    expect(defaultServeTeamFor(log, 2, 3)).toBe(1);
  });
  it("deciding set: no default (new toss)", () => {
    expect(defaultServeTeamFor(log, 3, 3)).toBeNull();
  });
});

describe("firstSlotOf", () => {
  it("is the team's first player", () => {
    const rot = buildServeRotation(["a1", "a2"], ["b1", "b2"]);
    expect(firstSlotOf(rot, 2)).toBe(1);
    expect(firstSlotOf(rot, 1)).toBe(0);
  });
});

describe("rebuildLiveState", () => {
  it("returns null for a log from before resume existed", () => {
    const log = [point({ team: 1, t1: 1, t2: 0, setNum: 1, pointNum: 1, serverTeam: 1 })];
    expect(rebuildLiveState(log)).toBeNull();
    expect(hasUnrebuildablePoints(log)).toBe(true);
    expect(hasUnrebuildablePoints([])).toBe(false);
  });

  it("rebuilds a set in progress: score, server, sides", () => {
    const log = [
      start(),
      point({ team: 2, t1: 0, t2: 1, setNum: 1, pointNum: 1, serverTeam: 1, serverPlayerId: "a1", nextServerTeam: 2, nextServerPlayerId: "b1", sideAfter: { t1: "left", t2: "right" } }),
      point({ team: 2, t1: 0, t2: 2, setNum: 1, pointNum: 2, serverTeam: 2, serverPlayerId: "b1", nextServerTeam: 2, nextServerPlayerId: "b1", sideAfter: { t1: "left", t2: "right" } }),
    ];
    const r = rebuildLiveState(log);
    expect(r.score1).toBe(0);
    expect(r.score2).toBe(2);
    expect(r.points).toBe(2);
    expect(r.serveIndex).toBe(1); // b1
    expect(r.serverPlayerId).toBe("b1");
    expect(r.side).toEqual({ t1: "left", t2: "right" });
    expect(r.betweenSets).toBeNull();
    expect(r.winner).toBeNull();
    expect(r.currentSetNum).toBe(1);
  });

  it("without sideAfter (older entries) flips sides every 7 points", () => {
    const log = [start()];
    for (let i = 1; i <= 7; i++) {
      log.push(point({ team: 1, t1: i, t2: 0, setNum: 1, pointNum: i, serverTeam: 1, serverPlayerId: "a1", nextServerTeam: 1, nextServerPlayerId: "a1" }));
    }
    expect(rebuildLiveState(log).side).toEqual({ t1: "right", t2: "left" });
  });

  it("applies referee corrections after the last point", () => {
    const log = [
      start(),
      point({ team: 1, t1: 1, t2: 0, setNum: 1, pointNum: 1, serverTeam: 1, serverPlayerId: "a1", nextServerTeam: 1, nextServerPlayerId: "a1", sideAfter: { t1: "left", t2: "right" } }),
      buildServeCorrectionEntry({ id: "c", team: 1, toPlayerId: "a2", toName: "A2" }),
      buildSideSwitchEntry({ id: "w", from: { t1: "left", t2: "right" }, to: { t1: "right", t2: "left" } }),
    ];
    const r = rebuildLiveState(log);
    expect(r.serverPlayerId).toBe("a2");
    expect(r.side).toEqual({ t1: "right", t2: "left" });
  });

  it("after a set that doesn't end the match: the break, with set 2's serve proposed", () => {
    const log = [
      start(),
      point({ team: 1, t1: 21, t2: 18, setNum: 1, pointNum: 39, serverTeam: 1, serverPlayerId: "a1", nextServerTeam: 1, nextServerPlayerId: "a1", sideAfter: { t1: "right", t2: "left" } }),
      buildSetEndEntry({ id: "e1", setNum: 1, winner: 1, s1: 21, s2: 18 }),
    ];
    // first serve of set 1 was by team 1 (the only point says so)
    const r = rebuildLiveState(log);
    expect(r.sets).toEqual([{ winner: 1, s1: 21, s2: 18 }]);
    expect(r.betweenSets.nextSetNum).toBe(2);
    expect(r.pauseServeTeam).toBe(2);
    expect(r.score1).toBe(0);
    expect(r.side).toEqual({ t1: "right", t2: "left" });
    expect(r.currentSetNum).toBe(2);
  });

  it("set 3 started: first to 15, serve from the set start", () => {
    const log = [
      start(),
      point({ team: 1, t1: 21, t2: 18, setNum: 1, pointNum: 39, serverTeam: 1, nextServerTeam: 1, nextServerPlayerId: "a1" }),
      buildSetEndEntry({ id: "e1", setNum: 1, winner: 1, s1: 21, s2: 18 }),
      buildSetStartEntry({ id: "t2", setNum: 2, serveIndex: 1, serveTeam: 2, side: { t1: "left", t2: "right" }, pointsToWin: 21 }),
      point({ team: 2, t1: 19, t2: 21, setNum: 2, pointNum: 40, serverTeam: 2, nextServerTeam: 2, nextServerPlayerId: "b2" }),
      buildSetEndEntry({ id: "e2", setNum: 2, winner: 2, s1: 19, s2: 21 }),
      buildSetStartEntry({ id: "t3", setNum: 3, serveIndex: 0, serveTeam: 1, side: { t1: "right", t2: "left" }, pointsToWin: 15 }),
    ];
    const r = rebuildLiveState(log);
    expect(r.sets).toHaveLength(2);
    expect(r.betweenSets).toBeNull();
    expect(r.pointsToWin).toBe(15);
    expect(r.serveIndex).toBe(0);
    expect(r.side).toEqual({ t1: "right", t2: "left" });
    expect(r.score1 + r.score2).toBe(0);
    expect(r.currentSetNum).toBe(3);
  });

  it("finished match: winner and the last set's score", () => {
    const log = [
      start({ setsPerMatch: 1 }),
      point({ team: 1, t1: 21, t2: 15, setNum: 1, pointNum: 36, serverTeam: 1, nextServerTeam: 1, nextServerPlayerId: "a1" }),
      buildSetEndEntry({ id: "e1", setNum: 1, winner: 1, s1: 21, s2: 15 }),
    ];
    const r = rebuildLiveState(log);
    expect(r.winner).toBe(1);
    expect(r.betweenSets).toBeNull();
    expect(r.score1).toBe(21);
    expect(r.score2).toBe(15);
  });

  it("a one-set match turned into best of 3 goes to the break", () => {
    const log = [
      start({ setsPerMatch: 1 }),
      point({ team: 1, t1: 21, t2: 15, setNum: 1, pointNum: 36, serverTeam: 2, nextServerTeam: 1, nextServerPlayerId: "a1" }),
      buildSetEndEntry({ id: "e1", setNum: 1, winner: 1, s1: 21, s2: 15 }),
      buildFormatChangeEntry({ id: "f", setsPerMatch: 3 }),
    ];
    const r = rebuildLiveState(log);
    // the set end alone decided the one-set match; the format change reopens it
    expect(r.setsPerMatch).toBe(3);
    expect(r.winner).toBeNull();
    expect(r.betweenSets.nextSetNum).toBe(2);
    expect(r.pauseServeTeam).toBe(1); // team 2 served first in set 1
  });

  it("a serving order fixed mid-match changes the rotation from there", () => {
    const log = [
      start({ setsPerMatch: 1 }),
      buildOrderChangeEntry({ id: "o", team: 2, order: ["b2", "b1"], serveIndex: 0 }),
      point({ team: 2, t1: 0, t2: 1, setNum: 1, pointNum: 1, serverTeam: 1, serverPlayerId: "a1", nextServerTeam: 2, nextServerPlayerId: "b2", sideAfter: { t1: "left", t2: "right" } }),
    ];
    const r = rebuildLiveState(log);
    expect(r.t2ServeOrder).toEqual(["b2", "b1"]);
    expect(r.serveIndex).toBe(1); // b2 is now team 2's first slot
    expect(r.serverPlayerId).toBe("b2");
  });

  it("Finish with 1 set closes the break with set 1's winner", () => {
    const log = [
      start(),
      point({ team: 2, t1: 18, t2: 21, setNum: 1, pointNum: 39, serverTeam: 2, nextServerTeam: 2, nextServerPlayerId: "b1" }),
      buildSetEndEntry({ id: "e1", setNum: 1, winner: 2, s1: 18, s2: 21 }),
      buildFormatChangeEntry({ id: "f", setsPerMatch: 1 }),
    ];
    const r = rebuildLiveState(log);
    expect(r.setsPerMatch).toBe(1);
    expect(r.winner).toBe(2);
    expect(r.betweenSets).toBeNull();
    expect([r.score1, r.score2]).toEqual([18, 21]);
  });

  it("toSavedGame keeps the tournament's sets as no override", () => {
    const log = [start()];
    const g = toSavedGame(rebuildLiveState(log), { matchId: "m", team1Id: "t1", team2Id: "t2", tournamentSets: 3 });
    expect(g.setsOverride).toBeNull();
    expect(g.gameStarted).toBe(true);
    expect(g.t1ServeOrder).toEqual(["a1", "a2"]);
    expect(g.history).toEqual([]);
  });
});
