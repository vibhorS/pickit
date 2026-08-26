"use client";

import Link from "next/link";
import { ArrowRight, User, Users } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { MovieNightListSelectionCard } from "@/components/movie-night/movie-night-list-selection-card";
import { EmptyState } from "@/components/ui/empty-state";
import { FadeIn } from "@/components/ui/fade-in";
import { buildAccessibleListCards } from "@/lib/collections/accessible-lists";
import { resolveCollectionCatalog } from "@/lib/collections/resolve-catalog";
import type { ItemKind } from "@/lib/items/types";
import { MOTION } from "@/lib/motion";
import { analytics } from "@/lib/observability/analytics";
import type { CollectionMovie } from "@/lib/services/movie-service";
import { useCollaborationStore } from "@/store/collaboration-store";
import { useCollectionStatsList } from "@/store/collection-stats-selector";
import { useCrewStore } from "@/store/crew-store";
import {
  EMPTY_CREATED_COLLECTIONS,
  EMPTY_PRODUCT_ITEMS,
  useLocalCollectionStore,
} from "@/store/local-collection-store";

type DecideStep = "kind" | "list" | "context";

function parseKind(value: string | null): ItemKind | null {
  if (value === "movie" || value === "product") return value;
  return null;
}

export function DecideFlow() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const reduceMotion = useReducedMotion();
  const crew = useCrewStore((state) => state.crew);
  const [navigating, setNavigating] = useState<"solo" | "crew" | null>(null);

  const kindParam = parseKind(searchParams.get("kind"));
  const listIdParam = searchParams.get("listId");

  const step: DecideStep = useMemo(() => {
    if (kindParam === "product" && listIdParam) return "list";
    if (kindParam && listIdParam) return "context";
    if (kindParam) return "list";
    return "kind";
  }, [kindParam, listIdParam]);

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

  const movieListCards = useMemo(() => {
    const movieCollections = collections.filter(
      (collection) => (collection.itemKind ?? "movie") === "movie",
    );
    const itemsByCollectionId = new Map<string, CollectionMovie[]>();
    movieCollections.forEach((collection) => {
      const index = collections.findIndex((entry) => entry.id === collection.id);
      itemsByCollectionId.set(
        collection.id,
        allStats[index]?.items ?? [],
      );
    });
    return buildAccessibleListCards({
      collections: movieCollections,
      itemsByCollectionId,
      memberships,
      activeUserId,
      requireMovies: true,
    });
  }, [activeUserId, allStats, collections, memberships]);

  const productListCards = useMemo(() => {
    return collections
      .filter((collection) => (collection.itemKind ?? "movie") === "product")
      .filter((collection) => {
        const collectionMemberships = memberships.filter(
          (membership) => membership.collectionId === collection.id,
        );
        return (
          collectionMemberships.length === 0 ||
          collectionMemberships.some(
            (membership) => membership.userId === activeUserId,
          )
        );
      })
      .map((collection) => {
        const products =
          byProductCollection[collection.id] ?? EMPTY_PRODUCT_ITEMS;
        return {
          collection,
          products,
          movieCount: products.length,
        };
      })
      .filter((card) => card.movieCount > 0);
  }, [activeUserId, byProductCollection, collections, memberships]);

  const selectedList = listIdParam
    ? collections.find((collection) => collection.id === listIdParam)
    : undefined;

  useEffect(() => {
    if (step !== "list" || !kindParam || !listIdParam) return;
    if (kindParam !== "product") return;
    router.replace(`/pick?listId=${encodeURIComponent(listIdParam)}`);
  }, [kindParam, listIdParam, router, step]);

  useEffect(() => {
    analytics.track("decide_opened", { entry: "decide_flow", step });
  }, [step]);

  function goToKind(kind: ItemKind) {
    analytics.track("decide_kind_selected", { kind });
    router.push(`/decide?kind=${kind}`);
  }

  function goToList(listId: string) {
    if (!kindParam) return;
    analytics.track("decide_list_selected", { kind: kindParam, listId });
    router.push(
      `/decide?kind=${kindParam}&listId=${encodeURIComponent(listId)}`,
    );
  }

  function goSolo() {
    if (!listIdParam || navigating) return;
    analytics.track("decide_context_selected", { context: "solo", listId: listIdParam });
    setNavigating("solo");
    const delay = reduceMotion ? 0 : 350;
    window.setTimeout(
      () => router.push(`/pick?listId=${encodeURIComponent(listIdParam)}`),
      delay,
    );
  }

  function goCrew() {
    if (!listIdParam || navigating || !crew) return;
    analytics.track("decide_context_selected", {
      context: "crew",
      listId: listIdParam,
      crewId: crew.id,
    });
    setNavigating("crew");
    const delay = reduceMotion ? 0 : 350;
    window.setTimeout(
      () =>
        router.push(
          `/movie-night?listId=${encodeURIComponent(listIdParam)}`,
        ),
      delay,
    );
  }

  if (step === "kind") {
    return (
      <FadeIn className="mx-auto w-full max-w-lg px-1 pb-16">
        <BackLink href="/" label="Home" />
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-netflix-red">
          Pick
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          What are you picking?
        </h1>
        <p className="mt-2 text-sm text-netflix-muted">
          Choose a category, then pick a list when you&apos;re ready.
        </p>
        <div className="mt-8 flex flex-col gap-4">
          <KindCard
            emoji="🎬"
            title="Something to watch"
            description="Movies and shows from your saved lists"
            onClick={() => goToKind("movie")}
          />
          <KindCard
            emoji="👟"
            title="Something to buy"
            description="Things you've saved for later"
            onClick={() => goToKind("product")}
          />
        </div>
      </FadeIn>
    );
  }

  if (step === "list" && kindParam === "movie") {
    return (
      <FadeIn className="mx-auto w-full max-w-4xl px-1 pb-16">
        <BackLink href="/decide" label="Back" />
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-netflix-red">
          Pick
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Choose a movie list
        </h1>
        <p className="mt-2 text-sm text-netflix-muted">
          Only lists with saved movies appear here.
        </p>
        {movieListCards.length === 0 ? (
          <div className="mt-10">
            <EmptyState
              title="No movie lists yet"
              description="Save a movie first, then come back to decide."
              actionHref={{ label: "Save a movie", href: "/capture" }}
            />
          </div>
        ) : (
          <div className="mt-8 flex flex-col gap-4">
            {movieListCards.map((card) => (
              <MovieNightListSelectionCard
                key={card.collection.id}
                collection={card.collection}
                movieCount={card.movieCount}
                posterUrls={card.items
                  .map((item) => item.movie.posterUrl)
                  .filter((url): url is string => Boolean(url))}
                selected={false}
                locked={false}
                onSelect={() => goToList(card.collection.id)}
              />
            ))}
          </div>
        )}
      </FadeIn>
    );
  }

  if (step === "list" && kindParam === "product") {
    return (
      <FadeIn className="mx-auto w-full max-w-4xl px-1 pb-16">
        <BackLink href="/decide" label="Back" />
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-netflix-red">
          Pick
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Choose a sneaker list
        </h1>
        <p className="mt-2 text-sm text-netflix-muted">
          Tap a list to start deciding solo.
        </p>
        {productListCards.length === 0 ? (
          <div className="mt-10">
            <EmptyState
              title="No sneaker lists yet"
              description="Save a sneaker first, then come back to decide."
              actionHref={{ label: "Save a sneaker", href: "/save/sneaker" }}
            />
          </div>
        ) : (
          <div className="mt-8 flex flex-col gap-4">
            {productListCards.map((card) => (
              <MovieNightListSelectionCard
                key={card.collection.id}
                collection={card.collection}
                movieCount={card.movieCount}
                posterUrls={card.products
                  .map((product) => product.imageUrl)
                  .filter((url): url is string => Boolean(url))}
                selected={false}
                locked={false}
                onSelect={() => goToList(card.collection.id)}
              />
            ))}
          </div>
        )}
      </FadeIn>
    );
  }

  if (step === "context" && kindParam === "movie" && selectedList) {
    return (
      <motion.div
        animate={{ scale: navigating && !reduceMotion ? 0.98 : 1 }}
        transition={{ duration: MOTION.durationSlow, ease: MOTION.ease }}
        className="mx-auto w-full max-w-lg px-1 pb-16"
      >
        <BackLink
          href={`/decide?kind=movie`}
          label="Back"
        />
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-netflix-red">
          Pick
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          How are you deciding?
        </h1>
        <p className="mt-2 text-sm text-netflix-muted">
          <span aria-hidden="true">{selectedList.emoji} </span>
          {selectedList.name}
        </p>
        <div className="mt-8 flex flex-col gap-3">
          <button
            type="button"
            disabled={Boolean(navigating)}
            onClick={goSolo}
            className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-white/[0.05] px-4 py-3 text-left transition hover:bg-white/[0.08]"
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-white/[0.06] text-white">
              <User className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold text-white">
                Just me
              </span>
              <span className="block text-xs text-netflix-muted">
                Swipe through your saved picks alone
              </span>
            </span>
            <ArrowRight className="size-4 text-netflix-muted" />
          </button>
          <button
            type="button"
            disabled={Boolean(navigating) || !crew}
            onClick={goCrew}
            className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-netflix-red/15 px-4 py-3 text-left ring-1 ring-netflix-red/35 transition hover:bg-netflix-red/20 disabled:opacity-50"
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-netflix-red/20 text-white">
              <Users className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold text-white">
                With my crew
              </span>
              <span className="block text-xs text-netflix-muted">
                {crew?.name
                  ? `Movie Night with ${crew.name}`
                  : "Join a crew to decide together"}
              </span>
            </span>
            <ArrowRight className="size-4 text-netflix-muted" />
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <FadeIn className="mx-auto w-full max-w-lg px-1 pb-16">
      <BackLink href="/decide" label="Back" />
      <EmptyState
        title="Could not continue"
        description="That list may have been removed. Pick another list."
        actionHref={{ label: "Start over", href: "/decide" }}
      />
    </FadeIn>
  );
}

function KindCard({
  emoji,
  title,
  description,
  onClick,
}: {
  emoji: string;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex min-h-[5.5rem] w-full items-center gap-4 rounded-2xl border border-white/10 bg-netflix-surface px-5 py-4 text-left shadow-[var(--shadow-card)] transition hover:border-white/20 hover:bg-white/[0.05]"
    >
      <span className="text-3xl" aria-hidden="true">
        {emoji}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-semibold text-white">{title}</span>
        <span className="mt-1 block text-sm text-netflix-muted">
          {description}
        </span>
      </span>
      <ArrowRight className="size-4 shrink-0 text-netflix-muted transition group-hover:translate-x-0.5 group-hover:text-white" />
    </button>
  );
}

function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <div className="mb-8">
      <Link href={href} prefetch className="btn-ghost -ml-3 inline-flex items-center gap-2">
        <span aria-hidden="true">←</span>
        {label}
      </Link>
    </div>
  );
}
