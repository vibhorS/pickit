"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Layers } from "lucide-react";
import { LiveRouletteView } from "@/components/movie-night/live-roulette-view";
import { MovieNightListSelectionCard } from "@/components/movie-night/movie-night-list-selection-card";
import { WinnerScreen } from "@/components/movie-night/winner-screen";
import { SoloRoundView } from "@/components/solo/solo-round-view";
import { SoloWinnerScreen } from "@/components/solo/solo-winner-screen";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FadeIn } from "@/components/ui/fade-in";
import { buildAccessibleListCards } from "@/lib/collections/accessible-lists";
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
      const kind = collection.itemKind ?? "movie";
      if (kind === "product") {
        itemsByCollectionId.set(collection.id, []);
        return;
      }
      itemsByCollectionId.set(collection.id, allStats[i]?.items ?? []);
    });
    const movieCards = buildAccessibleListCards({
      collections: collections.filter(
        (c) => (c.itemKind ?? "movie") === "movie",
      ),
      itemsByCollectionId,
      memberships,
      activeUserId,
      requireMovies: true,
    });

    const productCards = collections
      .filter((c) => (c.itemKind ?? "movie") === "product")
      .filter((c) =>
        memberships.filter((m) => m.collectionId === c.id).length === 0 ||
        memberships.some(
          (m) => m.collectionId === c.id && m.userId === activeUserId,
        ),
      )
      .map((collection) => {
        const products =
          byProductCollection[collection.id] ?? EMPTY_PRODUCT_ITEMS;
        return {
          collection,
          items: [] as CollectionMovie[],
          products,
          movieCount: products.length,
        };
      })
      .filter((card) => card.movieCount > 0);

    return [
      ...movieCards.map((card) => ({ ...card, products: [] as PickableItem[] })),
      ...productCards,
    ];
  }, [
    activeUserId,
    allStats,
    byProductCollection,
    collections,
    memberships,
  ]);

  const activeList = collections.find((c) => c.id === listId);
  const activeKind = activeList?.itemKind ?? "movie";

  const movieItemsById = useMemo(() => {
    const map = new Map<string, CollectionMovie>();
    for (const card of listCards) {
      for (const item of card.items) map.set(item.movie.id, item);
    }
    // Also from stats for current list mid-session
    if (listId) {
      const idx = collections.findIndex((c) => c.id === listId);
      for (const item of allStats[idx]?.items ?? []) {
        map.set(item.movie.id, item);
      }
    }
    return map;
  }, [allStats, collections, listCards, listId]);

  const productItemsById = useMemo(() => {
    const map = new Map<string, PickableItem>();
    for (const [cid, items] of Object.entries(byProductCollection)) {
      void cid;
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
        const p = pickableById.get(id);
        if (!p) return null;
        return {
          id: p.id,
          title: p.title,
          year: 0,
          runtime: 0,
          rating: 0,
          genres: [] as string[],
          overview: "",
          posterUrl: p.imageUrl,
          mediaType: "movie" as const,
        };
      })
      .filter((movie): movie is NonNullable<typeof movie> => Boolean(movie));
  }, [maybes, pickableById, watches]);

  if (!hasHydrated) {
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
          <Button onClick={reset}>Try another list</Button>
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
            onClick={reset}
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
        <Button className="mt-6" onClick={reset}>
          Back to lists
        </Button>
      </div>
    );
  }

  if (listCards.length === 0) {
    return (
      <FadeIn className="mx-auto w-full max-w-lg">
        <EmptyState
          icon={<Layers className="size-7" strokeWidth={1.5} />}
          title="No lists yet"
          description="Save movies or sneakers first, then decide."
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
        What are we picking?
      </h1>
      <p className="mt-2 text-sm text-netflix-muted">
        Movies and sneakers from your lists — same pools you save into.
      </p>
      <div className="mt-8 flex flex-col gap-4">
        {listCards.map((card) => {
          const kind = card.collection.itemKind ?? "movie";
          const count = card.movieCount;
          const posters =
            kind === "product"
              ? card.products
                  .map((p) => p.imageUrl)
                  .filter((url): url is string => Boolean(url))
              : card.items
                  .map((item) => item.movie.posterUrl)
                  .filter((url): url is string => Boolean(url));
          return (
            <MovieNightListSelectionCard
              key={card.collection.id}
              collection={card.collection}
              movieCount={count}
              posterUrls={posters}
              selected={false}
              locked={false}
              onSelect={() => {
                const ids =
                  kind === "product"
                    ? card.products.map((p) => p.id)
                    : card.items.map((item) => item.movie.id);
                startFromList(card.collection.id, ids);
              }}
            />
          );
        })}
      </div>
    </FadeIn>
  );
}
