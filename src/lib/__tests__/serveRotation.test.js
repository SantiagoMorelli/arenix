import { describe, it, expect } from "vitest";
import {
  buildServeRotation, findServerSlot, buildServeCorrectionEntry, streakWith,
  swapSides, buildSideSwitchEntry, isRefereeCorrection, teamServeOrder,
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
    expect(e.serveCorrection).toEqual({ team: 1, fromPlayerId: "a1", toPlayerId: "a2" });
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
  const rot = buildServeRotation(["a", "b", "c"], ["d", "e", "f"]);
  it("puts the player serving now on top", () => {
    expect(teamServeOrder(rot, 1, "a")).toEqual(["a", "b", "c"]);
  });
  it("rotates the list so the next server is on top", () => {
    expect(teamServeOrder(rot, 1, "b")).toEqual(["b", "c", "a"]);
    expect(teamServeOrder(rot, 2, "f")).toEqual(["f", "d", "e"]);
  });
  it("works with 2-player teams", () => {
    const r2 = buildServeRotation(["a", "b"], ["d", "e"]);
    expect(teamServeOrder(r2, 2, "e")).toEqual(["e", "d"]);
  });
  it("keeps rotation order when the top player is unknown", () => {
    expect(teamServeOrder(rot, 2, null)).toEqual(["d", "e", "f"]);
    expect(teamServeOrder(rot, 2, "zz")).toEqual(["d", "e", "f"]);
  });
  it("leaves out placeholder slots", () => {
    expect(teamServeOrder(buildServeRotation([], []), 1, null)).toEqual([]);
  });
});
