"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Lock } from "lucide-react";
import { MovieNightListSelectionCard } from "@/components/movie-night/movie-night-list-selection-card";
import { Button } from "@/components/ui/button";
import { FadeIn } from "@/components/ui/fade-in";
import { movieNightLiveService } from "@/lib/movie-night/live/service";
import type { MovieNightLiveSession } from "@/lib/movie-night/live/types";
import {
  formatTonightVibeLabel,
  resolveVibeNames,
} from "@/lib/movie-night/vibe-label";
import { MOTION, staggerContainer, staggerItem } from "@/lib/motion";
import type { Collection } from "@/lib/types";

export type MovieNightListOption = {
  collection: Collection;
  movieCount: number;
  posterUrls: string[];
};

type MovieNightListSelectionProps = {
  session: MovieNightLiveSession;
  lists: MovieNightListOption[];
  preferredListId?: string | null;
  onSessionChange: (session: MovieNightLiveSession) => void;
  onReadyForRounds?: () => void;
  onCancel: () => void;
};

export function MovieNightListSelection({
  session,
  lists,
  preferredListId,
  onSessionChange,
  onReadyForRounds,
  onCancel,
}: MovieNightListSelectionProps) {
  const [myChoice, setMyChoice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);
  const preferredAppliedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    void movieNightLiveService
      .myListChoice(session.id)
      .then((choice) => {
        if (!cancelled) setMyChoice(choice);
      })
      .catch(() => {
        if (!cancelled) setMyChoice(null);
      });
    return () => {
      cancelled = true;
    };
  }, [session.id, session.updatedAt]);

  // Brief synced resolve message once the server publishes the pool.
  useEffect(() => {
    if (session.state !== "MOVIE_ROUND") return;
    setResolving(true);
    const timer = window.setTimeout(() => {
      setResolving(false);
      onReadyForRounds?.();
    }, 1600);
    return () => window.clearTimeout(timer);
  }, [onReadyForRounds, session.state, session.updatedAt]);

  async function choose(listId: string) {
    if (myChoice || busy) return;
    setBusy(true);
    setError(null);
    setMyChoice(listId);
    try {
      const next = await movieNightLiveService.submitListChoice({
        sessionId: session.id,
        listId,
      });
      onSessionChange(next);
    } catch (err) {
      setMyChoice(null);
      setError(
        err instanceof Error ? err.message : "Could not lock your vibe.",
      );
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!preferredListId || myChoice || busy || preferredAppliedRef.current) {
      return;
    }
    const exists = lists.some(
      (entry) => entry.collection.id === preferredListId,
    );
    if (!exists) return;
    preferredAppliedRef.current = true;
    void choose(preferredListId);
  }, [busy, lists, myChoice, preferredListId]);

  async function cancel() {
    if (ending) return;
    setEnding(true);
    try {
      await movieNightLiveService.end(session.id);
    } catch {
      // Still leave.
    } finally {
      onCancel();
    }
  }

  const chosenName =
    lists.find((entry) => entry.collection.id === myChoice)?.collection.name ??
    null;

  const resolvedVibe = useMemo(() => {
    const names = resolveVibeNames(
      session.selectedListIds,
      lists.map((entry) => ({
        id: entry.collection.id,
        name: entry.collection.name,
      })),
    );
    return formatTonightVibeLabel(names);
  }, [lists, session.selectedListIds]);

  const choosingCopy =
    (session.expectedParticipantIds.length || 2) > 2
      ? "Everyone's choosing."
      : "You're both choosing.";

  if (resolving && session.state === "MOVIE_ROUND") {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-5 text-center">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: MOTION.duration, ease: MOTION.ease }}
        >
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-netflix-muted">
            Tonight&apos;s vibe
          </p>
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              delay: 0.12,
              duration: MOTION.duration,
              ease: MOTION.ease,
            }}
            className="mt-4 text-3xl font-semibold tracking-tight text-white"
          >
            {resolvedVibe}
          </motion.p>
        </motion.div>
      </div>
    );
  }

  return (
    <FadeIn className="mx-auto w-full max-w-4xl px-1 pb-16">
      <div className="mb-8 text-center sm:text-left">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-netflix-red">
          Movie Night
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          What&apos;s the vibe like tonight?
        </h1>
        <p className="mt-2 text-sm text-netflix-muted">
          Pick the mood for tonight. Their vibe stays private.
        </p>
        <AnimatePresence mode="wait">
          {myChoice ? (
            <motion.div
              key="locked"
              initial={{ opacity: 0, y: 8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28, ease: MOTION.ease }}
              className="mt-5 inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-white"
            >
              <motion.span
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 420, damping: 22 }}
                className="inline-flex size-7 items-center justify-center rounded-full bg-netflix-red/20 text-netflix-red"
              >
                <Lock className="size-3.5" aria-hidden="true" strokeWidth={2.25} />
              </motion.span>
              <span className="flex flex-col items-start gap-0.5 text-left sm:flex-row sm:items-center sm:gap-2">
                <span>
                  Your vibe is locked.
                  {chosenName ? (
                    <span className="text-netflix-muted"> {chosenName}</span>
                  ) : null}
                </span>
                <span className="text-xs font-normal text-netflix-muted sm:text-sm">
                  {choosingCopy}
                </span>
              </span>
            </motion.div>
          ) : null}
        </AnimatePresence>
        {error ? <p className="mt-3 text-sm text-rose-400">{error}</p> : null}
      </div>

      {lists.length === 0 ? (
        <p className="text-sm text-netflix-muted">
          Add movies to a list before choosing a vibe.
        </p>
      ) : (
        <motion.div
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          className="flex flex-col gap-4"
        >
          {lists.map((entry) => (
            <motion.div key={entry.collection.id} variants={staggerItem}>
              <MovieNightListSelectionCard
                collection={entry.collection}
                movieCount={entry.movieCount}
                posterUrls={entry.posterUrls}
                selected={myChoice === entry.collection.id}
                locked={Boolean(myChoice)}
                disabled={busy}
                onSelect={() => void choose(entry.collection.id)}
              />
            </motion.div>
          ))}
        </motion.div>
      )}

      <div className="mt-10 flex justify-center">
        <Button variant="ghost" disabled={ending} onClick={() => void cancel()}>
          Cancel Movie Night
        </Button>
      </div>
    </FadeIn>
  );
}
