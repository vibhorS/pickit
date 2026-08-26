"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { LiveRouletteView } from "@/components/movie-night/live-roulette-view";
import { WinnerScreen } from "@/components/movie-night/winner-screen";
import { SoloRoundView } from "@/components/solo/solo-round-view";
import { SoloWinnerScreen } from "@/components/solo/solo-winner-screen";
import { Button } from "@/components/ui/button";
import { FadeIn } from "@/components/ui/fade-in";
import { resolveCollectionCatalog } from "@/lib/collections/resolve-catalog";
import { movieToPickable } from "@/lib/items/pickable";
import type { PickableItem } from "@/lib/items/types";
import type { CollectionMovie } from "@/lib/services/movie-service";
import { useCollaborationStore } from "@/store/collaboration-store";
import { useCollectionStatsList } from "@/store/collection-stats-selector";
import {
  EMPTY_CREATED_COLLECTIONS,
  EMPTY_PRODUCT_ITEMS,
  useLocalCollectionStore,
} from "@/store/local-collection-store";
import { useSoloPickStore } from "@/store/solo-pick-store";

export function SoloPickFlow() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const listIdParam = searchParams.get("listId");
  const startedRef = useRef<string | null>(null);

  const [hasHydrated, setHasHydrated] = useState(false);
  const createdCollections = useLocalCollectionStore(
    (state) => state.createdCollections,
  );
  const collectionOverrides = useLocalCollectionStore(
    (state) => state.collectionOverrides,
  );
  const byProductCollection = useLocalCollectionStore(
    (state) => state.byProductCollection,
  );

  const phase = useSoloPickStore((state) => state.phase);
  const listId = useSoloPickStore((state) => state.listId);
  const itemIds = useSoloPickStore((state) => state.itemIds);
  const index = useSoloPickStore((state) => state.index);
  const winnerId = useSoloPickStore((state) => state.winnerId);
  const rouletteSeed = useSoloPickStore((state) => state.rouletteSeed);
  const rouletteStartedAt = useSoloPickStore((state) => state.rouletteStartedAt);
  const watches = useSoloPickStore((state) => state.watches);
  const maybes = useSoloPickStore((state) => state.maybes);
  const startFromList = useSoloPickStore((state) => state.startFromList);
  const choose = useSoloPickStore((state) => state.choose);
  const completeRoulette = useSoloPickStore((state) => state.completeRoulette);
  const reset = useSoloPickStore((state) => state.reset);

  useEffect(() => {
    const finish = () => {
      if (
        !useLocalCollectionStore.persist.hasHydrated() ||
        !useCollaborationStore.persist.hasHydrated() ||
        !useSoloPickStore.persist.hasHydrated()
      ) {
        return;
      }
      queueMicrotask(() => setHasHydrated(true));
    };
    const unsubs = [
      useLocalCollectionStore.persist.onFinishHydration(finish),
      useCollaborationStore.persist.onFinishHydration(finish),
      useSoloPickStore.persist.onFinishHydration(finish),
    ];
    finish();
    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, []);

  const collections = useMemo(
    () =>
      resolveCollectionCatalog(
        [],
        createdCollections ?? EMPTY_CREATED_COLLECTIONS,
        collectionOverrides,
      ),
    [collectionOverrides, createdCollections],
  );

  const collectionIds = useMemo(
    () => collections.map((collection) => collection.id),
    [collections],
  );
  const allStats = useCollectionStatsList(collectionIds);

  const activeList = collections.find((collection) => collection.id === listId);
  const activeKind = activeList?.itemKind ?? "movie";

  const movieItemsById = useMemo(() => {
    const map = new Map<string, CollectionMovie>();
    if (listId) {
      const idx = collections.findIndex((collection) => collection.id === listId);
      for (const item of allStats[idx]?.items ?? []) {
        map.set(item.movie.id, item);
      }
    }
    return map;
  }, [allStats, collections, listId]);

  const productItemsById = useMemo(() => {
    const map = new Map<string, PickableItem>();
    for (const items of Object.values(byProductCollection)) {
      for (const item of items) map.set(item.id, item);
    }
    return map;
  }, [byProductCollection]);

  const pickableById = useMemo(() => {
    const map = new Map<string, PickableItem>();
    for (const [id, movieItem] of movieItemsById) {
      map.set(id, movieToPickable(movieItem));
    }
    for (const [id, product] of productItemsById) {
      map.set(id, product);
    }
    return map;
  }, [movieItemsById, productItemsById]);

  useEffect(() => {
    if (!hasHydrated || !listIdParam) return;
    if (startedRef.current === listIdParam && listId === listIdParam) return;

    const collection = collections.find((entry) => entry.id === listIdParam);
    if (!collection) return;

    const kind = collection.itemKind ?? "movie";
    const ids =
      kind === "product"
        ? (byProductCollection[listIdParam] ?? EMPTY_PRODUCT_ITEMS).map(
            (item) => item.id,
          )
        : (allStats[
            collections.findIndex((entry) => entry.id === listIdParam)
          ]?.items ?? []
          ).map((item) => item.movie.id);

    startedRef.current = listIdParam;
    startFromList(listIdParam, ids);
  }, [
    allStats,
    byProductCollection,
    collections,
    hasHydrated,
    listId,
    listIdParam,
    startFromList,
  ]);

  useEffect(() => {
    if (!hasHydrated) return;
    if (listIdParam) return;
    if (phase !== "list" && listId) return;
    router.replace("/decide");
  }, [hasHydrated, listId, listIdParam, phase, router]);

  const currentPickable =
    phase === "deciding" && itemIds[index]
      ? pickableById.get(itemIds[index]!)
      : undefined;
  const winnerPickable = winnerId ? pickableById.get(winnerId) : undefined;
  const winnerMovie = winnerId ? movieItemsById.get(winnerId) : undefined;

  const rouletteMovies = useMemo(() => {
    const pool = watches.length > 0 ? watches : maybes;
    return pool
      .map((id) => {
        const pickable = pickableById.get(id);
        if (!pickable) return null;
        return {
          id: pickable.id,
          title: pickable.title,
          year: 0,
          runtime: 0,
          rating: 0,
          genres: [] as string[],
          overview: "",
          posterUrl: pickable.imageUrl,
          mediaType: "movie" as const,
        };
      })
      .filter((movie): movie is NonNullable<typeof movie> => Boolean(movie));
  }, [maybes, pickableById, watches]);

  if (!hasHydrated || (!listIdParam && phase === "list" && !listId)) {
    return (
      <div className="mx-auto flex min-h-[40vh] max-w-lg flex-1 items-center justify-center text-sm text-netflix-muted">
        Loading…
      </div>
    );
  }

  if (phase === "winner" && winnerPickable) {
    if (winnerPickable.kind === "movie" && winnerMovie) {
      return (
        <WinnerScreen
          movie={winnerMovie.movie}
          onPickAgain={reset}
          revealMode="direct"
          exitLabel="Pick again"
        />
      );
    }
    return <SoloWinnerScreen item={winnerPickable} onAgain={reset} />;
  }

  if (
    phase === "roulette" &&
    rouletteSeed != null &&
    rouletteMovies.length > 0 &&
    winnerId
  ) {
    return (
      <LiveRouletteView
        movies={rouletteMovies}
        seed={rouletteSeed}
        startedAt={rouletteStartedAt ?? new Date().toISOString()}
        winnerId={winnerId}
        introTitle="Too many good options."
        introSubtitle="Let's leave it to fate."
        onComplete={() => completeRoulette(winnerId)}
      />
    );
  }

  if (phase === "empty") {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-5 text-center">
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Nothing stuck tonight
        </h1>
        <p className="mt-3 text-sm text-netflix-muted">
          Try another list, or save a few more picks first.
        </p>
        <div className="mt-8 flex w-full max-w-xs flex-col gap-3">
          <Button onClick={() => router.push("/decide")}>Try another list</Button>
          <Link
            href={activeKind === "product" ? "/save/sneaker" : "/capture"}
            className="btn-secondary inline-flex min-h-11 w-full items-center justify-center"
          >
            Save something
          </Link>
        </div>
      </div>
    );
  }

  if (phase === "deciding" && currentPickable) {
    return (
      <div className="flex h-full min-h-0 flex-col overflow-hidden pb-1 sm:pb-10">
        <SoloRoundView
          item={currentPickable}
          movieItem={
            currentPickable.kind === "movie"
              ? movieItemsById.get(currentPickable.id)
              : undefined
          }
          deckSize={itemIds.length}
          onWant={() => choose(currentPickable.id, "watch")}
          onPass={() => choose(currentPickable.id, "pass")}
          onMaybe={() => choose(currentPickable.id, "maybe")}
        />
        <div className="shrink-0 pb-2 text-center">
          <button
            type="button"
            onClick={() => router.push("/decide")}
            className="text-xs text-netflix-muted hover:text-white"
          >
            Change list
          </button>
        </div>
      </div>
    );
  }

  if (phase === "deciding" && !currentPickable) {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center px-5 text-center">
        <p className="text-sm text-netflix-muted">
          Couldn&apos;t load this item. Try another list.
        </p>
        <Button className="mt-6" onClick={() => router.push("/decide")}>
          Back to Decide
        </Button>
      </div>
    );
  }

  return (
    <FadeIn className="mx-auto flex min-h-[40vh] max-w-lg items-center justify-center text-sm text-netflix-muted">
      Loading your pick…
    </FadeIn>
  );
}
