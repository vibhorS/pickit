"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Layers } from "lucide-react";
import { LiveRouletteView } from "@/components/movie-night/live-roulette-view";
import { MovieNightListSelectionCard } from "@/components/movie-night/movie-night-list-selection-card";
import { WinnerScreen } from "@/components/movie-night/winner-screen";
import { SoloRoundView } from "@/components/solo/solo-round-view";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FadeIn } from "@/components/ui/fade-in";
import { buildAccessibleListCards } from "@/lib/collections/accessible-lists";
import { resolveCollectionCatalog } from "@/lib/collections/resolve-catalog";
import type { CollectionMovie } from "@/lib/services/movie-service";
import { useCollaborationStore } from "@/store/collaboration-store";
import { useCollectionStatsList } from "@/store/collection-stats-selector";
import {
  EMPTY_CREATED_COLLECTIONS,
  useLocalCollectionStore,
} from "@/store/local-collection-store";
import { useSoloPickStore } from "@/store/solo-pick-store";

export function SoloPickFlow() {
  const [hasHydrated, setHasHydrated] = useState(false);
  const createdCollections = useLocalCollectionStore(
    (state) => state.createdCollections,
  );
  const collectionOverrides = useLocalCollectionStore(
    (state) => state.collectionOverrides,
  );
  const memberships = useCollaborationStore((state) => state.memberships);
  const activeUserId = useCollaborationStore((state) => state.activeUserId);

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
    () => collections.map((c) => c.id),
    [collections],
  );
  const allStats = useCollectionStatsList(collectionIds);

  const listCards = useMemo(() => {
    const itemsByCollectionId = new Map<string, CollectionMovie[]>();
    collections.forEach((collection, i) => {
      itemsByCollectionId.set(collection.id, allStats[i]?.items ?? []);
    });
    return buildAccessibleListCards({
      collections,
      itemsByCollectionId,
      memberships,
      activeUserId,
      requireMovies: true,
    });
  }, [activeUserId, allStats, collections, memberships]);

  const itemsById = useMemo(() => {
    const map = new Map<string, CollectionMovie>();
    for (const card of listCards) {
      for (const item of card.items) {
        map.set(item.movie.id, item);
      }
    }
    return map;
  }, [listCards]);

  const currentItem =
    phase === "deciding" && itemIds[index]
      ? itemsById.get(itemIds[index]!)
      : undefined;
  const winnerItem = winnerId ? itemsById.get(winnerId) : undefined;
  const rouletteMovies = useMemo(() => {
    const pool = watches.length > 0 ? watches : maybes;
    return pool
      .map((id) => itemsById.get(id)?.movie)
      .filter((movie): movie is NonNullable<typeof movie> => Boolean(movie));
  }, [itemsById, maybes, watches]);

  if (!hasHydrated) {
    return (
      <div className="mx-auto flex min-h-[40vh] max-w-lg flex-1 items-center justify-center text-sm text-netflix-muted">
        Loading…
      </div>
    );
  }

  if (phase === "winner" && winnerItem) {
    return (
      <WinnerScreen
        movie={winnerItem.movie}
        onPickAgain={reset}
        revealMode="direct"
        exitLabel="Pick again"
      />
    );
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
          <Button onClick={reset}>Try another list</Button>
          <Link
            href="/capture"
            className="btn-secondary inline-flex min-h-11 w-full items-center justify-center"
          >
            Save something
          </Link>
        </div>
      </div>
    );
  }

  if (phase === "deciding" && currentItem) {
    return (
      <div className="flex h-full min-h-0 flex-col overflow-hidden pb-1 sm:pb-10">
        <SoloRoundView
          item={currentItem}
          deckSize={itemIds.length}
          onWatch={() => choose(currentItem.movie.id, "watch")}
          onPass={() => choose(currentItem.movie.id, "pass")}
          onMaybe={() => choose(currentItem.movie.id, "maybe")}
        />
        <div className="shrink-0 pb-2 text-center">
          <button
            type="button"
            onClick={reset}
            className="text-xs text-netflix-muted hover:text-white"
          >
            Change list
          </button>
        </div>
      </div>
    );
  }

  if (phase === "deciding" && !currentItem) {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center px-5 text-center">
        <p className="text-sm text-netflix-muted">
          Couldn&apos;t load this title. Try another list.
        </p>
        <Button className="mt-6" onClick={reset}>
          Back to lists
        </Button>
      </div>
    );
  }

  // List selection — same reusable lists as Movie Night / Save.
  if (listCards.length === 0) {
    return (
      <FadeIn className="mx-auto w-full max-w-lg">
        <EmptyState
          icon={<Layers className="size-7" strokeWidth={1.5} />}
          title="No lists yet"
          description="Save a few movies first, then decide."
          actionHref={{ label: "Save", href: "/capture" }}
        />
      </FadeIn>
    );
  }

  return (
    <FadeIn className="mx-auto w-full max-w-4xl px-1 pb-16">
      <div className="mb-8">
        <Link
          href="/"
          prefetch
          className="btn-ghost -ml-3 inline-flex items-center gap-2"
        >
          <span aria-hidden="true">←</span>
          Home
        </Link>
      </div>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-netflix-red">
        Just me
      </p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
        What&apos;s the vibe like tonight?
      </h1>
      <p className="mt-2 text-sm text-netflix-muted">
        Same lists you save into — pick one and decide.
      </p>
      {listId ? (
        <p className="mt-2 text-xs text-netflix-muted">
          Continuing where you left off, or pick a list below to start fresh.
        </p>
      ) : null}
      <div className="mt-8 flex flex-col gap-4">
        {listCards.map((card) => (
          <MovieNightListSelectionCard
            key={card.collection.id}
            collection={card.collection}
            movieCount={card.movieCount}
            posterUrls={card.items
              .map((item) => item.movie.posterUrl)
              .filter((url): url is string => Boolean(url))}
            selected={false}
            locked={false}
            onSelect={() =>
              startFromList(
                card.collection.id,
                card.items.map((item) => item.movie.id),
              )
            }
          />
        ))}
      </div>
    </FadeIn>
  );
}
