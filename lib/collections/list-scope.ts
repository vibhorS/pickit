import type { Collection } from "@/lib/types";

export type ListScope = "personal" | "shared";

export function resolveListCrewId(
  scope: ListScope,
  activeCrewId: string | null | undefined,
): string | null {
  if (scope === "shared" && activeCrewId) return activeCrewId;
  return null;
}

export function listScopeFromCollection(
  collection: Pick<Collection, "householdId">,
): ListScope {
  return collection.householdId ? "shared" : "personal";
}

export function isSharedList(
  collection: Pick<Collection, "householdId">,
): boolean {
  return Boolean(collection.householdId);
}

export function listScopeLabel(
  collection: Pick<Collection, "householdId">,
  crewName?: string | null,
): string {
  if (!collection.householdId) return "Just me";
  return crewName ? `Shared · ${crewName}` : "Shared";
}
