import { describe, expect, it } from "vitest";
import {
  CREW_PRESENCE_ACTIVE_MS,
  isCrewMemberAppActive,
} from "@/lib/crew/presence-active";
import type { CrewPresence } from "@/lib/crew/types";

function presence(
  partial: Partial<CrewPresence> & Pick<CrewPresence, "updatedAt" | "status">,
): CrewPresence {
  return {
    userId: "u1",
    crewId: "c1",
    listId: null,
    ...partial,
  };
}

describe("isCrewMemberAppActive", () => {
  const now = Date.parse("2026-08-21T00:00:00.000Z");

  it("treats a recent online heartbeat as active", () => {
    expect(
      isCrewMemberAppActive(
        presence({
          status: "online",
          updatedAt: new Date(now - 15_000).toISOString(),
        }),
        now,
      ),
    ).toBe(true);
  });

  it("expires after the active threshold", () => {
    expect(
      isCrewMemberAppActive(
        presence({
          status: "online",
          updatedAt: new Date(
            now - CREW_PRESENCE_ACTIVE_MS - 1_000,
          ).toISOString(),
        }),
        now,
      ),
    ).toBe(false);
  });

  it("ignores offline status even if recently updated", () => {
    expect(
      isCrewMemberAppActive(
        presence({
          status: "offline",
          updatedAt: new Date(now - 1_000).toISOString(),
        }),
        now,
      ),
    ).toBe(false);
  });
});
