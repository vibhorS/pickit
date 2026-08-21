"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LiveRoundView } from "@/components/movie-night/live-round-view";
import { LiveRouletteView } from "@/components/movie-night/live-roulette-view";
import { WinnerScreen } from "@/components/movie-night/winner-screen";
import { Button } from "@/components/ui/button";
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
  const [undoing, setUndoing] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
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
      setCanUndo(true);
      try {
        const next = await movieNightLiveService.vote({
          sessionId: session.id,
          movieId: session.currentMovieId,
          vote,
        });
        onSessionChange(next);
        // Round may already have resolved — hide undo if server advanced.
        if (
          next.state !== "MOVIE_ROUND" ||
          next.currentMovieId !== session.currentMovieId
        ) {
          setCanUndo(false);
        }
      } catch (err) {
        setMyVote(null);
        setCanUndo(false);
        setError(err instanceof Error ? err.message : "Could not submit vote.");
      } finally {
        setBusy(false);
      }
    },
    [busy, myVote, onSessionChange, session.currentMovieId, session.id],
  );

  useEffect(() => {
    if (!myVote || !canUndo) return undefined;
    const timer = window.setTimeout(() => setCanUndo(false), 4500);
    return () => window.clearTimeout(timer);
  }, [canUndo, myVote, session.currentMovieId]);

  useEffect(() => {
    setCanUndo(false);
  }, [session.currentMovieId]);

  const handleUndo = useCallback(async () => {
    if (!session.currentMovieId || !myVote || undoing || !canUndo) return;
    setUndoing(true);
    setError(null);
    try {
      const next = await movieNightLiveService.undoVote({
        sessionId: session.id,
        movieId: session.currentMovieId,
      });
      setMyVote(null);
      setCanUndo(false);
      onSessionChange(next);
    } catch (err) {
      setCanUndo(false);
      setError(
        err instanceof Error
          ? err.message
          : "Could not undo — the round may have already moved on.",
      );
    } finally {
      setUndoing(false);
    }
  }, [
    canUndo,
    myVote,
    onSessionChange,
    session.currentMovieId,
    session.id,
    undoing,
  ]);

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
        onPickAgain={() => void finishExit(true)}
        fromRoulette={fromRoulette}
        exitLabel="Done for tonight"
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
        <h1 className="text-3xl font-bold tracking-tight text-white">
          No shared Watch tonight
        </h1>
        <p className="mt-3 text-sm text-netflix-muted">
          That happens. Try another vibe, or start fresh when you&apos;re ready.
        </p>
        <div className="mt-8 flex w-full max-w-xs flex-col gap-3">
          <Button onClick={() => void finishExit(false)} disabled={ending}>
            Try another vibe
          </Button>
          <Button
            variant="secondary"
            onClick={() => void finishExit(false)}
            disabled={ending}
          >
            Start over
          </Button>
        </div>
      </div>
    );
  }

  if (session.state === "MOVIE_ROUND" && currentItem) {
    return (
      <div className="flex h-full min-h-0 flex-col overflow-hidden pb-1 sm:pb-10">
        {error ? (
          <p className="mb-2 shrink-0 text-center text-sm text-rose-400">
            {error}
          </p>
        ) : null}
        <LiveRoundView
          item={currentItem}
          hasVoted={Boolean(myVote)}
          busy={busy}
          flashOutcome={flashOutcome}
          vibeLabel={vibeLabel}
          deckSize={session.activeMovieIds.length}
          canUndo={canUndo && Boolean(myVote)}
          undoing={undoing}
          onWatch={() => void handleVote("watch")}
          onPass={() => void handleVote("pass")}
          onUndo={() => void handleUndo()}
        />
      </div>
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
