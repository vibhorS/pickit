import { describe, expect, it } from "vitest";
import { resolveSoloOutcome } from "@/lib/solo/resolve";

describe("resolveSoloOutcome", () => {
  it("picks the single watch", () => {
    expect(resolveSoloOutcome({ watches: ["a"], maybes: [] })).toEqual({
      kind: "winner",
      winnerId: "a",
    });
  });

  it("roulettes multiple watches", () => {
    const result = resolveSoloOutcome(
      { watches: ["a", "b", "c"], maybes: ["d"] },
      1,
    );
    expect(result.kind).toBe("roulette");
    if (result.kind === "roulette") {
      expect(result.candidateIds).toEqual(["a", "b", "c"]);
    }
  });

  it("falls back to maybes when no watches", () => {
    expect(
      resolveSoloOutcome({ watches: [], maybes: ["m1", "m2"] }, 0).kind,
    ).toBe("roulette");
    expect(resolveSoloOutcome({ watches: [], maybes: ["m1"] })).toEqual({
      kind: "winner",
      winnerId: "m1",
    });
  });

  it("returns empty when nothing left", () => {
    expect(resolveSoloOutcome({ watches: [], maybes: [] })).toEqual({
      kind: "empty",
    });
  });
});
