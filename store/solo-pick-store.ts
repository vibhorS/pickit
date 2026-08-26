import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  phaseAfterChoice,
  resolveSoloOutcome,
} from "@/lib/solo/resolve";
import {
  emptySoloPickState,
  type SoloChoice,
  type SoloPickState,
} from "@/lib/solo/types";

type SoloPickStore = SoloPickState & {
  startFromList: (listId: string, itemIds: string[]) => void;
  choose: (itemId: string, choice: SoloChoice) => void;
  completeRoulette: (winnerId: string) => void;
  reset: () => void;
};

export const useSoloPickStore = create<SoloPickStore>()(
  persist(
    (set, get) => ({
      ...emptySoloPickState(),

      startFromList: (listId, itemIds) => {
        const unique = [...new Set(itemIds.filter(Boolean))];
        set({
          ...emptySoloPickState(),
          listId,
          itemIds: unique,
          phase: unique.length > 0 ? "deciding" : "empty",
          updatedAt: new Date().toISOString(),
        });
      },

      choose: (itemId, choice) => {
        const state = get();
        if (state.phase !== "deciding") return;
        const current = state.itemIds[state.index];
        if (!current || current !== itemId) return;

        const watches =
          choice === "watch" ? [...state.watches, itemId] : state.watches;
        const passes =
          choice === "pass" ? [...state.passes, itemId] : state.passes;
        const maybes =
          choice === "maybe" ? [...state.maybes, itemId] : state.maybes;

        const next = phaseAfterChoice({
          index: state.index,
          deckLength: state.itemIds.length,
          watches: state.watches,
          maybes: state.maybes,
          choice,
          itemId,
        });

        if (next.phase === "winner" && next.resolve?.kind === "winner") {
          set({
            watches,
            passes,
            maybes,
            index: next.nextIndex,
            phase: "winner",
            winnerId: next.resolve.winnerId,
            updatedAt: new Date().toISOString(),
          });
          return;
        }

        if (next.phase === "roulette" && next.resolve?.kind === "roulette") {
          set({
            watches,
            passes,
            maybes,
            index: next.nextIndex,
            phase: "roulette",
            rouletteSeed: next.resolve.seed,
            rouletteStartedAt: new Date().toISOString(),
            winnerId:
              next.resolve.candidateIds[
                Math.abs(next.resolve.seed) % next.resolve.candidateIds.length
              ] ?? null,
            updatedAt: new Date().toISOString(),
          });
          return;
        }

        set({
          watches,
          passes,
          maybes,
          index: next.nextIndex,
          phase: next.phase,
          updatedAt: new Date().toISOString(),
        });
      },

      completeRoulette: (winnerId) => {
        set({
          phase: "winner",
          winnerId,
          updatedAt: new Date().toISOString(),
        });
      },

      reset: () => set({ ...emptySoloPickState() }),
    }),
    {
      name: "pickit-solo-pick",
      partialize: (state) => ({
        listId: state.listId,
        itemIds: state.itemIds,
        index: state.index,
        watches: state.watches,
        passes: state.passes,
        maybes: state.maybes,
        phase: state.phase,
        winnerId: state.winnerId,
        rouletteSeed: state.rouletteSeed,
        rouletteStartedAt: state.rouletteStartedAt,
        updatedAt: state.updatedAt,
      }),
    },
  ),
);

/** Recompute winner when restoring a mid-roulette session (seed already set). */
export function peekSoloResolve(state: SoloPickState) {
  return resolveSoloOutcome({
    watches: state.watches,
    maybes: state.maybes,
  });
}
