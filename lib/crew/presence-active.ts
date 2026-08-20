import type { CrewPresence } from "@/lib/crew/types";

/** App-wide "active in PickIt" window (not Movie Night participation). */
export const CREW_PRESENCE_ACTIVE_MS = 60_000;

/**
 * True when the member has been seen in the app recently.
 * Uses presence.updated_at as last_seen (existing column).
 */
export function isCrewMemberAppActive(
  presence: CrewPresence | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (!presence) return false;
  if (presence.status === "offline") return false;
  const updated = Date.parse(presence.updatedAt);
  if (!Number.isFinite(updated)) return false;
  return nowMs - updated < CREW_PRESENCE_ACTIVE_MS;
}
