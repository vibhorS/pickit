import { describe, expect, it } from "vitest";
import {
  listScopeFromCollection,
  listScopeLabel,
  resolveListCrewId,
} from "@/lib/collections/list-scope";

describe("list scope", () => {
  it("defaults personal lists to null crew id", () => {
    expect(resolveListCrewId("personal", "crew-1")).toBeNull();
    expect(listScopeFromCollection({ householdId: null })).toBe("personal");
    expect(listScopeLabel({ householdId: null })).toBe("Just me");
  });

  it("maps shared lists to the active crew", () => {
    expect(resolveListCrewId("shared", "crew-1")).toBe("crew-1");
    expect(resolveListCrewId("shared", null)).toBeNull();
    expect(listScopeFromCollection({ householdId: "crew-1" })).toBe("shared");
    expect(listScopeLabel({ householdId: "crew-1" }, "Movie Night")).toBe(
      "Shared · Movie Night",
    );
  });
});
