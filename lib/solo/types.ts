/**
 * Solo Pick — client-owned decision ritual.
 * Uses the same lists as Save / Movie Night; never duplicates list data.
 * Extensible beyond movies via item ids (v1 = movie ids from a collection).
 */

export type SoloChoice = "watch" | "pass" | "maybe";

export type SoloPhase =
  | "list"
  | "deciding"
  | "roulette"
  | "winner"
  | "empty";

export type SoloPickState = {
  /** Selected reusable list (collection) id. */
  listId: string | null;
  /** Snapshot of item ids at start — order is the deck. */
  itemIds: string[];
  index: number;
  watches: string[];
  passes: string[];
  maybes: string[];
  phase: SoloPhase;
  winnerId: string | null;
  rouletteSeed: number | null;
  rouletteStartedAt: string | null;
  updatedAt: string;
};

export function emptySoloPickState(): SoloPickState {
  return {
    listId: null,
    itemIds: [],
    index: 0,
    watches: [],
    passes: [],
    maybes: [],
    phase: "list",
    winnerId: null,
    rouletteSeed: null,
    rouletteStartedAt: null,
    updatedAt: new Date().toISOString(),
  };
}
