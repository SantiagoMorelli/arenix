import { describe, it, expect } from "vitest";
import {
  buildServeRotation, findServerSlot, buildServeCorrectionEntry, streakWith,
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
