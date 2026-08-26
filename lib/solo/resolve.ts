import type { SoloChoice, SoloPhase } from "@/lib/solo/types";

export type SoloResolveInput = {
  watches: string[];
  maybes: string[];
};

export type SoloResolveResult =
  | { kind: "winner"; winnerId: string }
  | { kind: "roulette"; candidateIds: string[]; seed: number }
  | { kind: "empty" };

/** Pure Solo resolution — no multiplayer / server dependencies. */
export function resolveSoloOutcome(
  input: SoloResolveInput,
  seed = Date.now(),
): SoloResolveResult {
  const watches = [...new Set(input.watches)];
  const maybes = [...new Set(input.maybes)].filter(
    (id) => !watches.includes(id),
  );

  if (watches.length === 1) {
    return { kind: "winner", winnerId: watches[0]! };
  }
  if (watches.length > 1) {
    const winnerId = watches[Math.abs(seed) % watches.length]!;
    return { kind: "roulette", candidateIds: watches, seed };
  }
  if (maybes.length === 1) {
    return { kind: "winner", winnerId: maybes[0]! };
  }
  if (maybes.length > 1) {
    return { kind: "roulette", candidateIds: maybes, seed };
  }
  return { kind: "empty" };
}

export function phaseAfterChoice(args: {
  index: number;
  deckLength: number;
  watches: string[];
  maybes: string[];
  choice: SoloChoice;
  itemId: string;
}): { nextIndex: number; phase: SoloPhase; resolve?: SoloResolveResult } {
  const watches =
    args.choice === "watch"
      ? [...args.watches, args.itemId]
      : args.watches;
  const maybes =
    args.choice === "maybe" ? [...args.maybes, args.itemId] : args.maybes;
  const nextIndex = args.index + 1;

  if (nextIndex < args.deckLength) {
    return { nextIndex, phase: "deciding" };
  }

  const resolve = resolveSoloOutcome({ watches, maybes });
  if (resolve.kind === "winner") {
    return { nextIndex, phase: "winner", resolve };
  }
  if (resolve.kind === "roulette") {
    return { nextIndex, phase: "roulette", resolve };
  }
  return { nextIndex, phase: "empty", resolve };
}
