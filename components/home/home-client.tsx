"use client";

import Link from "next/link";
import {
  ArrowRight,
  Camera,
  Popcorn,
  User,
  Users,
  UserRound,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { FadeIn } from "@/components/ui/fade-in";
import { resolveCollectionCatalog } from "@/lib/collections/resolve-catalog";
import { collectionService } from "@/lib/services/collection-service";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { MOTION } from "@/lib/motion";
import { analytics } from "@/lib/observability/analytics";
import { useAuthStore } from "@/store/auth-store";
import { useLocalCollectionStore } from "@/store/local-collection-store";
import { useCollaborationStore } from "@/store/collaboration-store";
import { useCollectionStatsList } from "@/store/collection-stats-selector";
import { useCrewStore } from "@/store/crew-store";

type DecideStep = "idle" | "context";

export function HomeClient() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const profile = useAuthStore((state) => state.profile);
  const crew = useCrewStore((state) => state.crew);
  const [decideStep, setDecideStep] = useState<DecideStep>("idle");
  const [navigating, setNavigating] = useState<"solo" | "crew" | null>(null);
  const seedCollections = isSupabaseConfigured()
    ? []
    : collectionService.getAll();
  const createdCollections = useLocalCollectionStore(
    (state) => state.createdCollections,
  );
  const collectionOverrides = useLocalCollectionStore(
    (state) => state.collectionOverrides,
  );
  const memberships = useCollaborationStore((state) => state.memberships);
  const activeUserId = useCollaborationStore((state) => state.activeUserId);

  const collections = useMemo(() => {
    const merged = resolveCollectionCatalog(
      seedCollections,
      createdCollections,
      collectionOverrides,
    );
    return merged.filter((collection) => {
      const collectionMemberships = memberships.filter(
        (membership) => membership.collectionId === collection.id,
      );
      return (
        collectionMemberships.length === 0 ||
        collectionMemberships.some(
          (membership) => membership.userId === activeUserId,
        )
      );
    });
  }, [
    activeUserId,
    collectionOverrides,
    createdCollections,
    memberships,
    seedCollections,
  ]);

  const recentCollections = useMemo(
    () => collections.slice(0, 3),
    [collections],
  );
  const stats = useCollectionStatsList(
    recentCollections.map((entry) => entry.id),
  );

  function openDecide() {
    analytics.track("decide_opened", { entry: "home" });
    setDecideStep("context");
  }

  function goSolo() {
    if (navigating) return;
    analytics.track("decide_context_selected", { context: "solo" });
    setNavigating("solo");
    const delay = reduceMotion ? 0 : 400;
    window.setTimeout(() => router.push("/pick"), delay);
  }

  function goCrew() {
    if (navigating) return;
    analytics.track("decide_context_selected", {
      context: "crew",
      crewId: crew?.id ?? null,
    });
    setNavigating("crew");
    const delay = reduceMotion ? 0 : 400;
    window.setTimeout(() => router.push("/movie-night"), delay);
  }

  return (
    <motion.div
      animate={{
        scale: navigating && !reduceMotion ? 0.975 : 1,
      }}
      transition={{ duration: MOTION.durationSlow, ease: MOTION.ease }}
      className="mx-auto flex min-h-[75vh] w-full max-w-xl flex-col px-1 pb-8"
    >
      <FadeIn className="relative py-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-16 -top-16 size-56 rounded-full bg-netflix-red/10 blur-3xl"
        />
        <div className="relative">
          <div className="flex items-start justify-between gap-3">
            <p className="text-3xl font-bold tracking-[-0.04em] text-white">
              PickIt<span className="text-netflix-red">.</span>
            </p>
            <Link
              href="/profile"
              prefetch
              aria-label="Profile"
              className="inline-flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-white/[0.06] text-white transition hover:bg-white/[0.1]"
            >
              {profile?.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profile.avatarUrl}
                  alt=""
                  className="size-full object-cover"
                />
              ) : profile?.displayName ? (
                <span
                  className="flex size-full items-center justify-center text-sm font-semibold"
                  style={{ backgroundColor: profile.color }}
                >
                  {profile.displayName.slice(0, 1).toUpperCase()}
                </span>
              ) : (
                <UserRound
                  className="size-5"
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
              )}
            </Link>
          </div>
          <h1 className="mt-6 text-4xl font-bold leading-[1.02] tracking-[-0.04em] text-white">
            What should we watch tonight?
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-netflix-muted">
            Save freely. Decide when you&apos;re ready.
          </p>

          <div className="mt-8 grid gap-3">
            <button
              type="button"
              onClick={openDecide}
              disabled={Boolean(navigating)}
              className="btn-primary inline-flex min-h-14 w-full flex-col items-center justify-center gap-0.5 px-7 py-3 text-base shadow-[var(--shadow-elevated)]"
            >
              <span className="inline-flex items-center gap-2 font-semibold tracking-tight">
                <Popcorn className="size-5" aria-hidden="true" />
                Decide
                <ArrowRight className="size-4" aria-hidden="true" />
              </span>
              {crew?.name ? (
                <span className="text-[0.7rem] font-medium tracking-wide text-white/70">
                  Alone or with {crew.name}
                </span>
              ) : (
                <span className="text-[0.7rem] font-medium tracking-wide text-white/70">
                  Alone or with your crew
                </span>
              )}
            </button>

            <div className="grid grid-cols-2 gap-3">
              <Link
                href="/capture"
                prefetch
                className="group inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-sm font-medium text-white/90 transition hover:bg-white/[0.06]"
              >
                <Camera className="size-4 text-netflix-red" aria-hidden="true" />
                Save movie
              </Link>
              <Link
                href="/save/sneaker"
                prefetch
                className="group inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-sm font-medium text-white/90 transition hover:bg-white/[0.06]"
              >
                <span aria-hidden="true">👟</span>
                Save sneaker
              </Link>
            </div>
          </div>

          <section className="mt-8">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-netflix-red">
                Recent lists
              </p>
              <Link
                href="/collections"
                prefetch
                className="text-xs font-medium text-netflix-muted transition hover:text-white"
              >
                View all →
              </Link>
            </div>
            <div className="mt-3 space-y-3">
              {recentCollections.length === 0 ? (
                <p className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-4 text-sm text-netflix-muted">
                  No lists yet. Save a recommendation to start.
                </p>
              ) : (
                recentCollections.map((collection, index) => {
                  const stat = stats[index];
                  const movieCount = stat?.totalMovies ?? 0;
                  return (
                    <Link
                      key={collection.id}
                      href={`/collection/${collection.id}`}
                      className="block rounded-2xl border border-white/10 bg-netflix-surface p-4 transition hover:bg-white/[0.05]"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xl" aria-hidden="true">
                          {collection.emoji}
                        </span>
                        <p className="truncate text-base font-semibold text-white">
                          {collection.name}
                        </p>
                      </div>
                      <p className="mt-2 text-sm text-netflix-muted">
                        {movieCount === 1
                          ? "1 movie"
                          : `${movieCount} movies`}
                      </p>
                    </Link>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </FadeIn>

      <AnimatePresence>
        {decideStep === "context" ? (
          <motion.div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-10 backdrop-blur-md sm:items-center sm:pb-10"
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.25 }}
            onClick={() => {
              if (!navigating) setDecideStep("idle");
            }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="decide-context-title"
              initial={reduceMotion ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: 16 }}
              transition={{ duration: reduceMotion ? 0 : 0.28, ease: MOTION.ease }}
              className="w-full max-w-md rounded-3xl border border-white/10 bg-netflix-surface p-6 shadow-[var(--shadow-elevated)]"
              onClick={(event) => event.stopPropagation()}
            >
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-netflix-red">
                Decide
              </p>
              <h2
                id="decide-context-title"
                className="mt-3 text-2xl font-bold tracking-tight text-white"
              >
                How are we picking?
              </h2>
              <div className="mt-6 flex flex-col gap-3">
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
                      Choose a list and decide alone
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
                        ? crew.name
                        : "Join a crew to decide together"}
                    </span>
                  </span>
                  <ArrowRight className="size-4 text-netflix-muted" />
                </button>
              </div>
              <button
                type="button"
                className="btn-ghost mt-4 w-full"
                disabled={Boolean(navigating)}
                onClick={() => setDecideStep("idle")}
              >
                Cancel
              </button>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
}
