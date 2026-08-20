"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Layers } from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { MovieNightListSelection } from "@/components/movie-night/movie-night-list-selection";
import { MovieNightWaitingRoom } from "@/components/movie-night/movie-night-waiting-room";
import { SyncedMovieNightPlay } from "@/components/movie-night/synced-movie-night-play";
import { CrewPresenceBar } from "@/components/crew/crew-presence-bar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FadeIn } from "@/components/ui/fade-in";
import { resolveCollectionCatalog } from "@/lib/collections/resolve-catalog";
import { movieNightLiveService } from "@/lib/movie-night/live/service";
import type { MovieNightLiveSession } from "@/lib/movie-night/live/types";
import {
  formatTonightVibeLabel,
  resolveVibeNames,
} from "@/lib/movie-night/vibe-label";
import { staggerContainer, staggerItem } from "@/lib/motion";
import type { MovieNightCollectionCard } from "@/lib/movie-night-types";
import { analytics } from "@/lib/observability/analytics";
import type { CollectionMovie } from "@/lib/services/movie-service";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { useAuthStore } from "@/store/auth-store";
import { useCollaborationStore } from "@/store/collaboration-store";
import { useCollectionStatsList } from "@/store/collection-stats-selector";
import { useCrewStore } from "@/store/crew-store";
import {
  EMPTY_CREATED_COLLECTIONS,
  useLocalCollectionStore,
} from "@/store/local-collection-store";

type MovieNightFlowProps = {
  cards: MovieNightCollectionCard[];
};

export function MovieNightFlow({ cards }: MovieNightFlowProps) {
  const profile = useAuthStore((state) => state.profile);
  const [hasHydrated, setHasHydrated] = useState(false);
  const [session, setSession] = useState<MovieNightLiveSession | null>(null);
  const [isParticipant, setIsParticipant] = useState(false);
  const [holdListResolve, setHoldListResolve] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [joining, setJoining] = useState(false);
  const restoredRef = useRef(false);

  const createdCollections = useLocalCollectionStore(
    (state) => state.createdCollections,
  );
  const collectionOverrides = useLocalCollectionStore(
    (state) => state.collectionOverrides,
  );
  const memberships = useCollaborationStore((state) => state.memberships);
  const activeUserId = useCollaborationStore((state) => state.activeUserId);
  const collectionIds = useMemo(
    () => [
      ...cards.map((card) => card.collection.id),
      ...(createdCollections ?? EMPTY_CREATED_COLLECTIONS).map(
        (collection) => collection.id,
      ),
    ],
    [cards, createdCollections],
  );
  const allStats = useCollectionStatsList(collectionIds);
  const statsById = useMemo(
    () =>
      new Map(
        collectionIds.map((collectionId, index) => [
          collectionId,
          allStats[index],
        ]),
      ),
    [collectionIds, allStats],
  );

  const crew = useCrewStore((state) => state.crew);
  const members = useCrewStore((state) => state.members);
  const crewId = crew?.id;
  const crewMemberCount = members.length;

  useEffect(() => {
    analytics.track("movie_night_opened", { collectionCount: cards.length });
  }, [cards.length]);

  useEffect(() => {
    const finish = () => {
      if (
        !useLocalCollectionStore.persist.hasHydrated() ||
        !useCollaborationStore.persist.hasHydrated()
      ) {
        return;
      }
      queueMicrotask(() => setHasHydrated(true));
    };
    const unsubLocal = useLocalCollectionStore.persist.onFinishHydration(finish);
    const unsubCollaboration =
      useCollaborationStore.persist.onFinishHydration(finish);
    if (
      useLocalCollectionStore.persist.hasHydrated() &&
      useCollaborationStore.persist.hasHydrated()
    ) {
      finish();
    }
    return () => {
      unsubLocal();
      unsubCollaboration();
    };
  }, []);

  const resolvedCards = useMemo(() => {
    const merged = resolveCollectionCatalog(
      cards.map((card) => card.collection),
      createdCollections ?? EMPTY_CREATED_COLLECTIONS,
      collectionOverrides,
    );
    return merged
      .map((collection) => {
        const seedCard = cards.find(
          (card) => card.collection.id === collection.id,
        );
        const items =
          statsById.get(collection.id)?.items ?? seedCard?.items ?? [];
        return { collection, items, movieCount: items.length };
      })
      .filter((card) => {
        if (card.movieCount <= 0) return false;
        const collectionMemberships = memberships.filter(
          (membership) => membership.collectionId === card.collection.id,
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
    cards,
    collectionOverrides,
    createdCollections,
    memberships,
    statsById,
  ]);

  const listOptions = useMemo(
    () =>
      resolvedCards.map((card) => ({
        collection: card.collection,
        movieCount: card.movieCount,
        posterUrls: card.items
          .map((item) => item.movie.posterUrl)
          .filter((url): url is string => Boolean(url)),
      })),
    [resolvedCards],
  );

  const catalogItems = useMemo(() => {
    const byId = new Map<string, CollectionMovie>();
    for (const card of resolvedCards) {
      for (const item of card.items) {
        byId.set(item.movie.id, item);
      }
    }
    return [...byId.values()];
  }, [resolvedCards]);

  const tonightVibeLabel = useMemo(() => {
    if (!session?.selectedListIds.length) return null;
    const names = resolveVibeNames(
      session.selectedListIds,
      listOptions.map((entry) => ({
        id: entry.collection.id,
        name: entry.collection.name,
      })),
    );
    return formatTonightVibeLabel(names);
  }, [listOptions, session?.selectedListIds]);

  const applySession = useCallback((next: MovieNightLiveSession | null) => {
    setSession(next);
  }, []);

  const onLiveSessionChange = useCallback((next: MovieNightLiveSession) => {
    setSession((prev) => {
      if (!prev) return next;
      if (
        prev.state === "LIST_SELECTION" &&
        next.state === "MOVIE_ROUND"
      ) {
        setHoldListResolve(true);
      }
      const prevUpdated = Date.parse(prev.updatedAt);
      const nextUpdated = Date.parse(next.updatedAt);
      if (
        prev.id === next.id &&
        !Number.isNaN(prevUpdated) &&
        !Number.isNaN(nextUpdated) &&
        prevUpdated > nextUpdated
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  // Restore active session (read-only).
  useEffect(() => {
    if (!hasHydrated || !isSupabaseConfigured() || !crewId || !profile) {
      return;
    }
    if (restoredRef.current) return;
    restoredRef.current = true;
    let cancelled = false;
    void (async () => {
      try {
        const active = await movieNightLiveService.getActive(crewId);
        if (cancelled || !active) return;
        const participant = await movieNightLiveService.amParticipant(
          active.id,
        );
        if (cancelled) return;
        setIsParticipant(participant);
        applySession(active);
      } catch (err) {
        if (!cancelled) {
          setLiveError(
            err instanceof Error
              ? err.message
              : "Could not restore Movie Night.",
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applySession, crewId, hasHydrated, profile]);

  // Subscribe + read-only refresh while waiting / selecting.
  useEffect(() => {
    if (!session) return undefined;
    if (
      session.state !== "WAITING_FOR_CREW" &&
      session.state !== "LIST_SELECTION"
    ) {
      return undefined;
    }
    const unsub = movieNightLiveService.subscribe(
      session.id,
      onLiveSessionChange,
    );
    const timer = window.setInterval(() => {
      void movieNightLiveService.refresh(session.id).then((next) => {
        if (next) onLiveSessionChange(next);
      });
    }, 2500);
    return () => {
      unsub();
      window.clearInterval(timer);
    };
  }, [onLiveSessionChange, session]);

  async function startMovieNight() {
    if (!crewId || starting) return;
    setStarting(true);
    setLiveError(null);
    try {
      const existing = await movieNightLiveService.getActive(crewId);
      if (existing) {
        const participant = await movieNightLiveService.amParticipant(
          existing.id,
        );
        setIsParticipant(participant);
        applySession(existing);
        return;
      }
      const next = await movieNightLiveService.start(crewId);
      setIsParticipant(true);
      applySession(next);
      analytics.track("movie_night_started", { mode: "synced" });
    } catch (err) {
      setLiveError(
        err instanceof Error
          ? err.message
          : "Could not start Movie Night. Apply the redesign migration in Supabase.",
      );
    } finally {
      setStarting(false);
    }
  }

  async function joinMovieNight() {
    if (!session || joining) return;
    setJoining(true);
    setLiveError(null);
    try {
      const next = await movieNightLiveService.join(session.id);
      setIsParticipant(true);
      onLiveSessionChange(next);
    } catch (err) {
      setLiveError(
        err instanceof Error ? err.message : "Could not join Movie Night.",
      );
    } finally {
      setJoining(false);
    }
  }

  function exitToLobby() {
    applySession(null);
    setIsParticipant(false);
    setLiveError(null);
    restoredRef.current = false;
  }

  if (!hasHydrated) {
    return (
      <div className="mx-auto flex min-h-[40vh] max-w-lg flex-1 items-center justify-center text-sm text-netflix-muted">
        Loading Movie Night…
      </div>
    );
  }

  const body = (() => {
    if (session?.state === "WAITING_FOR_CREW") {
      const invite = !isParticipant && session.hostUserId !== profile?.id;
      return (
        <MovieNightWaitingRoom
          mode={invite ? "invite" : "host"}
          busy={joining}
          error={liveError}
          onJoin={invite ? () => void joinMovieNight() : undefined}
          onCancel={
            invite
              ? undefined
              : () => {
                  void movieNightLiveService
                    .end(session.id)
                    .finally(() => exitToLobby());
                }
          }
        />
      );
    }

    if (session?.state === "LIST_SELECTION" || holdListResolve) {
      if (!session) return null;
      return (
        <MovieNightListSelection
          session={session}
          lists={listOptions}
          onSessionChange={onLiveSessionChange}
          onReadyForRounds={() => setHoldListResolve(false)}
          onCancel={() => {
            setHoldListResolve(false);
            exitToLobby();
          }}
        />
      );
    }

    if (
      session &&
      (session.state === "MOVIE_ROUND" ||
        session.state === "ROULETTE" ||
        session.state === "WINNER" ||
        session.state === "COMPLETE")
    ) {
      return (
        <SyncedMovieNightPlay
          session={session}
          catalogItems={catalogItems}
          vibeLabel={tonightVibeLabel}
          onSessionChange={onLiveSessionChange}
          onExit={exitToLobby}
        />
      );
    }

    if (resolvedCards.length === 0) {
      return (
        <FadeIn className="mx-auto w-full max-w-lg">
          <EmptyState
            icon={<Layers className="size-7" strokeWidth={1.5} />}
            title="No lists yet"
            description="Add a few movies to a list first, then start Movie Night."
            actionHref={{ label: "Go to Lists", href: "/collections" }}
          />
        </FadeIn>
      );
    }

    return (
      <FadeIn className="mx-auto w-full max-w-4xl">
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

        <div className="mb-10">
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Movie Night
          </h1>
          <p className="mt-2 max-w-xl text-sm text-netflix-muted">
            Wait for your crew, pick lists together, then Watch or Pass in sync.
            Nobody browses alone.
          </p>
          {liveError ? (
            <p className="mt-3 text-sm text-rose-400">{liveError}</p>
          ) : null}
        </div>

        <div className="mb-10">
          <Button
            className="min-h-12 px-8"
            disabled={starting || !crewId}
            onClick={() => void startMovieNight()}
          >
            {starting ? "Starting…" : "Start Movie Night"}
          </Button>
          {!crewId ? (
            <p className="mt-3 text-sm text-netflix-muted">
              Join a Crew before starting Movie Night.
            </p>
          ) : crewMemberCount > 1 ? (
            <p className="mt-3 text-sm text-netflix-muted">
              Your crew will join before anyone chooses a list.
            </p>
          ) : (
            <p className="mt-3 text-sm text-netflix-muted">
              Solo crew can choose a list right away.
            </p>
          )}
        </div>

        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-netflix-muted">
          Lists ready tonight
        </p>
        <motion.div
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          className="flex flex-col gap-3"
        >
          {listOptions.map((entry) => (
            <motion.div
              key={entry.collection.id}
              variants={staggerItem}
              className="rounded-2xl border border-white/5 bg-netflix-surface/60 px-5 py-4"
            >
              <p className="text-lg font-semibold text-white">
                <span aria-hidden="true" className="mr-2">
                  {entry.collection.emoji}
                </span>
                {entry.collection.name}
              </p>
              <p className="mt-1 text-sm text-netflix-muted">
                {entry.movieCount === 1
                  ? "1 movie"
                  : `${entry.movieCount} movies`}
              </p>
            </motion.div>
          ))}
        </motion.div>
      </FadeIn>
    );
  })();

  const lockViewport =
    session?.state === "MOVIE_ROUND" ||
    session?.state === "ROULETTE" ||
    session?.state === "WINNER";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <CrewPresenceBar sticky />
      <div
        className={`min-h-0 flex-1 ${
          lockViewport ? "overflow-hidden" : "overflow-y-auto overscroll-contain"
        }`}
      >
        {body}
      </div>
    </div>
  );
}
