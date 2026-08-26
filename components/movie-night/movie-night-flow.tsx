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
import { useSearchParams } from "next/navigation";
import { MovieNightListSelection } from "@/components/movie-night/movie-night-list-selection";
import { MovieNightResumePrompt } from "@/components/movie-night/movie-night-resume-prompt";
import { MovieNightWaitingRoom } from "@/components/movie-night/movie-night-waiting-room";
import { MovieNightWhoIsWatching } from "@/components/movie-night/movie-night-who-is-watching";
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

type LobbyGate = "idle" | "resume" | "who";

export function MovieNightFlow({ cards }: MovieNightFlowProps) {
  const searchParams = useSearchParams();
  const preferredListId = searchParams.get("listId");
  const profile = useAuthStore((state) => state.profile);
  const [hasHydrated, setHasHydrated] = useState(false);
  const [session, setSession] = useState<MovieNightLiveSession | null>(null);
  const [isParticipant, setIsParticipant] = useState(false);
  const [holdListResolve, setHoldListResolve] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [joining, setJoining] = useState(false);
  const [ending, setEnding] = useState(false);
  const [lobbyGate, setLobbyGate] = useState<LobbyGate>("idle");
  const [pendingActive, setPendingActive] =
    useState<MovieNightLiveSession | null>(null);
  const [selectedWatcherIds, setSelectedWatcherIds] = useState<string[]>([]);
  const [joinedParticipantIds, setJoinedParticipantIds] = useState<string[]>(
    [],
  );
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
  const profileId = profile?.id;

  const memberOptions = useMemo(
    () =>
      members.map((member) => ({
        userId: member.userId,
        displayName:
          member.profile?.displayName?.trim() ||
          (member.userId === profileId ? "You" : "Crewmate"),
      })),
    [members, profileId],
  );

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
        if ((card.collection.itemKind ?? "movie") !== "movie") return false;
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
      if (prev.state === "LIST_SELECTION" && next.state === "MOVIE_ROUND") {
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

  // Restore active session for refresh / reconnect (not for Start CTA).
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

  // Poll who has joined Movie Night (not app presence).
  useEffect(() => {
    if (!session || session.state !== "WAITING_FOR_CREW") {
      setJoinedParticipantIds([]);
      return undefined;
    }
    let cancelled = false;
    const pull = () => {
      void movieNightLiveService
        .listParticipantIds(session.id)
        .then((ids) => {
          if (!cancelled) setJoinedParticipantIds(ids);
        })
        .catch(() => {
          /* keep last known */
        });
    };
    pull();
    const timer = window.setInterval(pull, 2000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [session]);

  const waitingParticipants = useMemo(() => {
    if (!session) return [];
    const expected =
      session.expectedParticipantIds.length > 0
        ? session.expectedParticipantIds
        : members.map((m) => m.userId);
    const joined = new Set(joinedParticipantIds);
    return expected.map((userId) => {
      const member = memberOptions.find((m) => m.userId === userId);
      return {
        userId,
        displayName: member?.displayName ?? "Crewmate",
        joined: joined.has(userId),
      };
    });
  }, [joinedParticipantIds, memberOptions, members, session]);

  function resetLobbyGate() {
    setLobbyGate("idle");
    setPendingActive(null);
    setLiveError(null);
  }

  function beginWhoIsWatching() {
    const defaults =
      profileId != null
        ? members.map((m) => m.userId).includes(profileId)
          ? [profileId]
          : []
        : [];
    // 2-person crews: both selected by default for a fast start.
    if (crewMemberCount === 2) {
      setSelectedWatcherIds(members.map((m) => m.userId));
    } else {
      setSelectedWatcherIds(defaults);
    }
    setLobbyGate("who");
  }

  async function createNight(expectedIds: string[]) {
    if (!crewId) return;
    const next = await movieNightLiveService.start(crewId, expectedIds);
    setIsParticipant(true);
    resetLobbyGate();
    applySession(next);
    analytics.track("movie_night_started", { mode: "synced" });
  }

  async function onStartClicked() {
    if (!crewId || starting) return;
    setStarting(true);
    setLiveError(null);
    try {
      const existing = await movieNightLiveService.getActive(crewId);
      if (existing) {
        setPendingActive(existing);
        setLobbyGate("resume");
        return;
      }
      if (crewMemberCount >= 3) {
        beginWhoIsWatching();
        return;
      }
      // Solo or 2-person: start with the full crew roster.
      await createNight(members.map((m) => m.userId));
    } catch (err) {
      setLiveError(
        err instanceof Error
          ? err.message
          : "Could not start Movie Night.",
      );
    } finally {
      setStarting(false);
    }
  }

  async function resumeExisting() {
    if (!pendingActive || starting) return;
    setStarting(true);
    setLiveError(null);
    try {
      const participant = await movieNightLiveService.amParticipant(
        pendingActive.id,
      );
      setIsParticipant(participant);
      resetLobbyGate();
      applySession(pendingActive);
      analytics.track("movie_night_resumed", { mode: "synced" });
    } catch (err) {
      setLiveError(
        err instanceof Error ? err.message : "Could not resume Movie Night.",
      );
    } finally {
      setStarting(false);
    }
  }

  async function startFresh() {
    if (!pendingActive || starting) return;
    setStarting(true);
    setLiveError(null);
    try {
      // End via lifecycle — do not delete.
      await movieNightLiveService.end(pendingActive.id);
      setPendingActive(null);
      if (crewMemberCount >= 3) {
        beginWhoIsWatching();
        return;
      }
      await createNight(members.map((m) => m.userId));
    } catch (err) {
      setLiveError(
        err instanceof Error
          ? err.message
          : "Could not end the previous Movie Night.",
      );
    } finally {
      setStarting(false);
    }
  }

  async function startFromWhoWatching() {
    if (starting) return;
    setStarting(true);
    setLiveError(null);
    try {
      await createNight(selectedWatcherIds);
    } catch (err) {
      setLiveError(
        err instanceof Error
          ? err.message
          : "Could not start Movie Night. Apply the latest Movie Night migration in Supabase.",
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
    setHoldListResolve(false);
    resetLobbyGate();
    restoredRef.current = false;
  }

  function toggleWatcher(userId: string) {
    if (userId === profileId) return;
    setSelectedWatcherIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId],
    );
  }

  if (!hasHydrated) {
    return (
      <div className="mx-auto flex min-h-[40vh] max-w-lg flex-1 items-center justify-center text-sm text-netflix-muted">
        Loading Movie Night…
      </div>
    );
  }

  const body = (() => {
    if (lobbyGate === "resume" && pendingActive) {
      return (
        <MovieNightResumePrompt
          busy={starting}
          onResume={() => void resumeExisting()}
          onStartFresh={() => void startFresh()}
          onCancel={resetLobbyGate}
        />
      );
    }

    if (lobbyGate === "who") {
      return (
        <MovieNightWhoIsWatching
          members={memberOptions}
          selectedIds={selectedWatcherIds}
          currentUserId={profileId ?? ""}
          busy={starting}
          error={liveError}
          onToggle={toggleWatcher}
          onStart={() => void startFromWhoWatching()}
          onCancel={resetLobbyGate}
        />
      );
    }

    if (session?.state === "WAITING_FOR_CREW") {
      const invite = !isParticipant && session.hostUserId !== profile?.id;
      return (
        <MovieNightWaitingRoom
          mode={invite ? "invite" : "host"}
          busy={joining}
          ending={ending}
          error={liveError}
          participants={waitingParticipants}
          onJoin={invite ? () => void joinMovieNight() : undefined}
          onCancel={
            invite
              ? undefined
              : () => {
                  setEnding(true);
                  void movieNightLiveService
                    .end(session.id)
                    .finally(() => {
                      setEnding(false);
                      exitToLobby();
                    });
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
          preferredListId={preferredListId}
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
            Private choices. Shared outcome. Pick a vibe, then swipe together.
          </p>
          {liveError ? (
            <p className="mt-3 text-sm text-rose-400">{liveError}</p>
          ) : null}
        </div>

        <div className="mb-10">
          <Button
            className="min-h-12 px-8"
            disabled={starting || !crewId}
            onClick={() => void onStartClicked()}
          >
            {starting ? "Starting…" : "Start Movie Night"}
          </Button>
          {!crewId ? (
            <p className="mt-3 text-sm text-netflix-muted">
              Join a Crew before starting Movie Night.
            </p>
          ) : crewMemberCount >= 3 ? (
            <p className="mt-3 text-sm text-netflix-muted">
              You&apos;ll choose who&apos;s watching tonight.
            </p>
          ) : crewMemberCount > 1 ? (
            <p className="mt-3 text-sm text-netflix-muted">
              Your crew joins before anyone chooses a vibe.
            </p>
          ) : (
            <p className="mt-3 text-sm text-netflix-muted">
              Solo crew can choose a vibe right away.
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
