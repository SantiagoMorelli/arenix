import { describe, it, expect } from "vitest";
import {
  buildServeRotation, findServerSlot, buildServeCorrectionEntry, streakWith,
  swapSides, buildSideSwitchEntry, isRefereeCorrection, teamServeOrder,
  isSetUnplayed, changeServerRoster,
} from "../../hooks/liveGame/serveRotation";

describe("findServerSlot", () => {
  const rot = buildServeRotation(["a1", "a2"], ["b1", "b2"]);
  it("finds the slot of a player in their team", () => {
    expect(findServerSlot(rot, 1, "a2")).toBe(2);
    expect(findServerSlot(rot, 2, "b1")).toBe(1);
  });
  it("returns -1 for a player of the other team", () => {
    expect(findServerSlot(rot, 1, "b1")).toBe(-1);
  });
});

describe("buildServeCorrectionEntry", () => {
  const e = buildServeCorrectionEntry({ id: "x", team: 1, fromPlayerId: "a1", toPlayerId: "a2", toName: "Ana" });
  it("is never read as a point or a serve", () => {
    expect(e.team).toBeUndefined();
    expect(e.setNum).toBeUndefined();
    expect(e.serverPlayerId).toBeUndefined();
    expect(e.timestamp).toBeUndefined();
  });
  it("records who was corrected", () => {
    expect(e.serveCorrection).toEqual({ team: 1, fromTeam: 1, fromPlayerId: "a1", toPlayerId: "a2" });
    expect(e.msg).toBe("Serve changed to Ana");
  });
});

describe("streakWith", () => {
  const p = (team) => ({ team });
  it("counts the run at the end of the log", () => {
    expect(streakWith([p(2), p(1), p(1)], 1)).toBe(3);
    expect(streakWith([p(1), p(2)], 1)).toBe(1);
  });
  it("is not broken by a serve correction", () => {
    const corr = buildServeCorrectionEntry({ id: "c", team: 1, toPlayerId: "a2" });
    expect(streakWith([p(1), p(1), corr], 1)).toBe(3);
  });
  it("is still broken by a set separator", () => {
    expect(streakWith([p(1), { msg: "SET 1 ENDED" }], 1)).toBe(1);
  });
});

describe("swapSides", () => {
  it("puts both teams on the other side", () => {
    expect(swapSides({ t1: "left", t2: "right" })).toEqual({ t1: "right", t2: "left" });
    expect(swapSides({ t1: "right", t2: "left" })).toEqual({ t1: "left", t2: "right" });
  });
});

describe("buildSideSwitchEntry", () => {
  const e = buildSideSwitchEntry({ id: "s", from: { t1: "left", t2: "right" }, to: { t1: "right", t2: "left" } });
  it("is never read as a point or a serve", () => {
    expect(e.team).toBeUndefined();
    expect(e.setNum).toBeUndefined();
    expect(e.serverPlayerId).toBeUndefined();
    expect(e.timestamp).toBeUndefined();
  });
  it("records the sides before and after", () => {
    expect(e.sideSwitch).toEqual({ from: { t1: "left", t2: "right" }, to: { t1: "right", t2: "left" } });
    expect(e.msg).toBe("Sides switched");
  });
  it("counts as a referee correction, not a set separator", () => {
    expect(isRefereeCorrection(e)).toBe(true);
    expect(isRefereeCorrection({ msg: "SET 1 ENDED" })).toBe(false);
    expect(isRefereeCorrection({ team: 1 })).toBe(false);
  });
  it("doesn't break a streak", () => {
    expect(streakWith([{ team: 2 }, { team: 2 }, e], 2)).toBe(3);
  });
});

describe("teamServeOrder", () => {
  it("lists each team's players in its fixed serving order", () => {
    const rot = buildServeRotation(["a", "b", "c"], ["d", "e", "f"]);
    expect(teamServeOrder(rot, 1)).toEqual(["a", "b", "c"]);
    expect(teamServeOrder(rot, 2)).toEqual(["d", "e", "f"]);
  });
  it("works with teams of different sizes", () => {
    const rot = buildServeRotation(["a", "b", "c"], ["d", "e"]);
    expect(teamServeOrder(rot, 2)).toEqual(["d", "e"]);
  });
  it("leaves out placeholder slots", () => {
    expect(teamServeOrder(buildServeRotation([], []), 1)).toEqual([]);
  });
});

describe("isSetUnplayed", () => {
  it("is true only at 0–0", () => {
    expect(isSetUnplayed(0, 0)).toBe(true);
    expect(isSetUnplayed(1, 0)).toBe(false);
    expect(isSetUnplayed(0, 1)).toBe(false);
  });
});

describe("changeServerRoster", () => {
  const rot = buildServeRotation(["a1", "a2"], ["b1", "b2"]);
  it("lists only the serving team once a point is played", () => {
    expect(changeServerRoster(rot, 2, false).map(r => r.playerId)).toEqual(["b1", "b2"]);
  });
  it("lists both teams before the first point of the set", () => {
    expect(changeServerRoster(rot, 1, true).map(r => r.playerId)).toEqual(["a1", "a2", "b1", "b2"]);
  });
  it("puts the teams in the order asked (e.g. left side first)", () => {
    expect(changeServerRoster(rot, 1, true, [2, 1]).map(r => r.playerId)).toEqual(["b1", "b2", "a1", "a2"]);
  });
  it("leaves out placeholder slots", () => {
    const empty = buildServeRotation([], []);
    expect(changeServerRoster(empty, 1, true)).toEqual([]);
  });
});

describe("buildServeCorrectionEntry across teams", () => {
  it("records the team the serve came from", () => {
    const e = buildServeCorrectionEntry({ id: "y", team: 2, fromTeam: 1, fromPlayerId: "a1", toPlayerId: "b1", toName: "Bea" });
    expect(e.serveCorrection).toEqual({ team: 2, fromTeam: 1, fromPlayerId: "a1", toPlayerId: "b1" });
    expect(e.team).toBeUndefined();
  });
  it("defaults the from team to the same team", () => {
    const e = buildServeCorrectionEntry({ id: "z", team: 1, toPlayerId: "a2" });
    expect(e.serveCorrection.fromTeam).toBe(1);
  });
});
