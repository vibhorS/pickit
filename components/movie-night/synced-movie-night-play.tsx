"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LiveRoundView } from "@/components/movie-night/live-round-view";
import { LiveRouletteView } from "@/components/movie-night/live-roulette-view";
import { WinnerScreen } from "@/components/movie-night/winner-screen";
import { Button } from "@/components/ui/button";
import { FadeIn } from "@/components/ui/fade-in";
import {
  hydrateQueueFromSession,
  queueCoversSession,
} from "@/lib/movie-night/live/hydrate-queue";
import { movieNightLiveService } from "@/lib/movie-night/live/service";
import type { MovieNightLiveSession } from "@/lib/movie-night/live/types";
import type { CollectionMovie } from "@/lib/services/movie-service";
import type { Movie } from "@/lib/types";

type SyncedMovieNightPlayProps = {
  session: MovieNightLiveSession;
  /** Catalog seed only — resolved movies come from session.activeMovieIds. */
  catalogItems?: CollectionMovie[];
  /** Subtle vibe eyebrow on the decision screen (UI only). */
  vibeLabel?: string | null;
  onSessionChange: (session: MovieNightLiveSession) => void;
  onExit: () => void;
};

export function SyncedMovieNightPlay({
  session,
  catalogItems = [],
  vibeLabel = null,
  onSessionChange,
  onExit,
}: SyncedMovieNightPlayProps) {
  const [queueItems, setQueueItems] = useState<CollectionMovie[]>([]);
  const [hydrateState, setHydrateState] = useState<
    "loading" | "ready" | "error"
  >("loading");
  const [hydrateAttempt, setHydrateAttempt] = useState(0);
  const [myVote, setMyVote] = useState<"watch" | "pass" | null>(null);
  const [busy, setBusy] = useState(false);
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flashOutcome, setFlashOutcome] = useState<
    MovieNightLiveSession["lastOutcome"]
  >(null);
  const prevOutcomeKey = useRef<string | null>(null);
  const finishingRef = useRef(false);
  const lineupKey = useMemo(
    () =>
      [
        session.id,
        session.activeMovieIds.join(","),
        session.maybeMovieIds.join(","),
        session.winnerMovieId ?? "",
        session.currentMovieId ?? "",
      ].join("|"),
    [
      session.activeMovieIds,
      session.currentMovieId,
      session.id,
      session.maybeMovieIds,
      session.winnerMovieId,
    ],
  );
  const catalogSeedKey = useMemo(
    () => catalogItems.map((item) => item.movie.id).join(","),
    [catalogItems],
  );
  const catalogRef = useRef(catalogItems);
  catalogRef.current = catalogItems;
  const sessionRef = useRef(session);
  sessionRef.current = session;

  useEffect(() => {
    let cancelled = false;
    setHydrateState("loading");
    void (async () => {
      try {
        const activeSession = sessionRef.current;
        const next = await hydrateQueueFromSession(
          activeSession,
          catalogRef.current,
        );
        if (cancelled) return;
        if (
          !queueCoversSession(next, activeSession) &&
          activeSession.currentMovieId
        ) {
          setQueueItems(next);
          setHydrateState("error");
          return;
        }
        setQueueItems(next);
        setHydrateState("ready");
      } catch {
        if (!cancelled) {
          setQueueItems([]);
          setHydrateState("error");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [catalogSeedKey, hydrateAttempt, lineupKey]);

  useEffect(() => {
    void movieNightLiveService.heartbeat(session.id);
    return movieNightLiveService.subscribe(session.id, onSessionChange);
  }, [onSessionChange, session.id]);

  // Read-only refresh fallback while Realtime may lag.
  useEffect(() => {
    if (
      session.state !== "MOVIE_ROUND" &&
      session.state !== "ROULETTE" &&
      session.state !== "LIST_SELECTION" &&
      session.state !== "WAITING_FOR_CREW"
    ) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      void movieNightLiveService.refresh(session.id).then((next) => {
        if (next) onSessionChange(next);
      });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [onSessionChange, session.id, session.state]);

  const clearLocalLiveState = useCallback(() => {
    setQueueItems([]);
    setMyVote(null);
    setFlashOutcome(null);
    setError(null);
    setHydrateState("loading");
  }, []);

  const finishExit = useCallback(
    async (markComplete: boolean) => {
      if (finishingRef.current) return;
      finishingRef.current = true;
      setEnding(true);
      try {
        if (markComplete && session.state !== "COMPLETE") {
          await movieNightLiveService.end(session.id);
        }
      } catch {
        // Still leave local live UI so the user can start again.
      } finally {
        clearLocalLiveState();
        onExit();
      }
    },
    [clearLocalLiveState, onExit, session.id, session.state],
  );

  useEffect(() => {
    const key = `${session.lastOutcome ?? ""}:${session.lastOutcomeMovieId ?? ""}:${session.updatedAt}`;
    if (
      session.lastOutcome &&
      session.lastOutcome !== "match" &&
      key !== prevOutcomeKey.current
    ) {
      prevOutcomeKey.current = key;
      setFlashOutcome(session.lastOutcome);
      const timer = window.setTimeout(() => setFlashOutcome(null), 1600);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [
    session.lastOutcome,
    session.lastOutcomeMovieId,
    session.updatedAt,
  ]);

  useEffect(() => {
    if (!session.currentMovieId || session.state !== "MOVIE_ROUND") {
      setMyVote(null);
      return;
    }
    let cancelled = false;
    void movieNightLiveService
      .myVote(session.id, session.currentMovieId)
      .then((vote) => {
        if (!cancelled) setMyVote(vote);
      })
      .catch(() => {
        if (!cancelled) setMyVote(null);
      });
    return () => {
      cancelled = true;
    };
  }, [session.currentMovieId, session.id, session.state, session.updatedAt]);

  const handleVote = useCallback(
    async (vote: "watch" | "pass") => {
      if (!session.currentMovieId || myVote || busy) return;
      setBusy(true);
      setError(null);
      setMyVote(vote);
      try {
        const next = await movieNightLiveService.vote({
          sessionId: session.id,
          movieId: session.currentMovieId,
          vote,
        });
        onSessionChange(next);
      } catch (err) {
        setMyVote(null);
        setError(err instanceof Error ? err.message : "Could not submit vote.");
      } finally {
        setBusy(false);
      }
    },
    [busy, myVote, onSessionChange, session.currentMovieId, session.id],
  );

  const handleRouletteComplete = useCallback(async () => {
    try {
      const next = await movieNightLiveService.completeRoulette(session.id);
      onSessionChange(next);
    } catch {
      const refreshed = await movieNightLiveService.refresh(session.id);
      if (refreshed) onSessionChange(refreshed);
    }
  }, [onSessionChange, session.id]);

  const byId = useMemo(() => {
    const map = new Map<string, CollectionMovie>();
    for (const item of queueItems) map.set(item.movie.id, item);
    return map;
  }, [queueItems]);

  const currentItem = session.currentMovieId
    ? byId.get(session.currentMovieId)
    : undefined;
  const winnerItem = session.winnerMovieId
    ? byId.get(session.winnerMovieId)
    : undefined;
  const rouletteMovies = session.maybeMovieIds
    .map((id) => byId.get(id)?.movie)
    .filter((movie): movie is Movie => Boolean(movie));

  if (hydrateState === "loading" && session.state === "MOVIE_ROUND") {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center px-5 text-center">
        <p className="text-sm text-netflix-muted">Loading tonight&apos;s lineup…</p>
      </div>
    );
  }

  if (
    (hydrateState === "error" ||
      (session.state === "MOVIE_ROUND" &&
        session.currentMovieId &&
        !currentItem)) &&
    session.state === "MOVIE_ROUND"
  ) {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center px-5 text-center">
        <h1 className="text-xl font-semibold text-white">
          Movie data failed to load.
        </h1>
        <p className="mt-2 text-sm text-netflix-muted">
          The session is live, but this device couldn&apos;t resolve the current
          title.
        </p>
        <Button
          className="mt-8"
          onClick={() => setHydrateAttempt((n) => n + 1)}
        >
          Retry
        </Button>
        <Button
          variant="ghost"
          className="mt-3"
          onClick={() => void finishExit(true)}
          disabled={ending}
        >
          Exit
        </Button>
      </div>
    );
  }

  if (session.state === "WINNER" && winnerItem) {
    const fromRoulette = session.rouletteSeed != null;
    return (
      <WinnerScreen
        movie={winnerItem.movie}
        source={winnerItem.source}
        metadata={winnerItem.metadata}
        addedByUserId={winnerItem.addedByUserId}
        onPickAgain={() => void finishExit(true)}
        headline={fromRoulette ? "🎉 Tonight's Pick" : "✨ It's a Match ✨"}
        primaryLabel="Watch Tonight"
        exitLabel="End Session"
      />
    );
  }

  if (
    session.state === "ROULETTE" &&
    session.rouletteSeed != null &&
    rouletteMovies.length > 0
  ) {
    return (
      <LiveRouletteView
        movies={rouletteMovies}
        seed={session.rouletteSeed}
        startedAt={session.rouletteStartedAt ?? session.updatedAt}
        winnerId={session.winnerMovieId ?? rouletteMovies[0]!.id}
        onComplete={() => void handleRouletteComplete()}
      />
    );
  }

  if (session.state === "COMPLETE") {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-5 text-center">
        <h1 className="text-3xl font-bold text-white">No matches tonight.</h1>
        <p className="mt-3 text-sm text-netflix-muted">
          Nobody landed on the same Watch. Start again when you&apos;re ready.
        </p>
        <Button
          className="mt-8"
          onClick={() => void finishExit(false)}
          disabled={ending}
        >
          Start Again
        </Button>
      </div>
    );
  }

  if (session.state === "MOVIE_ROUND" && currentItem) {
    return (
      <FadeIn className="pb-10">
        {vibeLabel ? (
          <p className="mb-4 text-center text-xs font-medium tracking-[0.04em] text-netflix-muted">
            Tonight&apos;s vibe · {vibeLabel}
          </p>
        ) : (
          <p className="mb-4 text-center text-xs font-medium uppercase tracking-[0.18em] text-netflix-muted">
            Movie Night
          </p>
        )}
        {error ? (
          <p className="mb-4 text-center text-sm text-rose-400">{error}</p>
        ) : null}
        <LiveRoundView
          item={currentItem}
          hasVoted={Boolean(myVote)}
          busy={busy}
          flashOutcome={flashOutcome}
          onWatch={() => void handleVote("watch")}
          onPass={() => void handleVote("pass")}
        />
      </FadeIn>
    );
  }

  return (
    <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center px-5 text-center">
      <p className="text-sm text-netflix-muted">Syncing Movie Night…</p>
      <Button
        variant="ghost"
        className="mt-6"
        onClick={() => void finishExit(true)}
        disabled={ending}
      >
        Exit
      </Button>
    </div>
  );
}
