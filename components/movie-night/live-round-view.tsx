"use client";

import { Heart, RotateCcw, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { DecisionMovieCard } from "@/components/movie-night/decision-movie-card";
import { SwipeableVoteShell } from "@/components/rating/swipeable-vote-shell";
import { Button } from "@/components/ui/button";
import type { CollectionMovie } from "@/lib/services/movie-service";
import type { MovieNightLastOutcome } from "@/lib/movie-night/live/types";

const BALLOT_HINT_KEY = "pickit.secretBallotSeen";

type LiveRoundViewProps = {
  item: CollectionMovie;
  hasVoted: boolean;
  busy: boolean;
  flashOutcome: MovieNightLastOutcome | null;
  vibeLabel?: string | null;
  /** Soft pool size — not a progress counter. */
  deckSize?: number | null;
  canUndo?: boolean;
  undoing?: boolean;
  onWatch: () => void;
  onPass: () => void;
  onUndo?: () => void;
};

export function LiveRoundView({
  item,
  hasVoted,
  busy,
  flashOutcome,
  vibeLabel = null,
  deckSize = null,
  canUndo = false,
  undoing = false,
  onWatch,
  onPass,
  onUndo,
}: LiveRoundViewProps) {
  const inputLocked = hasVoted || busy;
  const [showBallotCue, setShowBallotCue] = useState(false);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(BALLOT_HINT_KEY) === "1") return;
      setShowBallotCue(true);
      window.sessionStorage.setItem(BALLOT_HINT_KEY, "1");
      const timer = window.setTimeout(() => setShowBallotCue(false), 2800);
      return () => window.clearTimeout(timer);
    } catch {
      setShowBallotCue(true);
      const timer = window.setTimeout(() => setShowBallotCue(false), 2800);
      return () => window.clearTimeout(timer);
    }
  }, []);

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col overflow-hidden">
      <div className="shrink-0 px-1 pb-2 pt-1 text-center sm:pb-3">
        {vibeLabel ? (
          <p className="text-sm font-medium tracking-tight text-white/90">
            <span className="text-netflix-muted">Tonight&apos;s vibe</span>
            <span className="mx-1.5 text-white/35">·</span>
            <span>{vibeLabel}</span>
          </p>
        ) : (
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-netflix-muted">
            Movie Night
          </p>
        )}
        {deckSize != null && deckSize > 0 ? (
          <p className="mt-1 text-[0.7rem] text-netflix-muted/80">
            {deckSize === 1 ? "1 movie tonight" : `${deckSize} movies tonight`}
          </p>
        ) : null}
        <AnimatePresence mode="wait">
          {showBallotCue ? (
            <motion.div
              key="ballot"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-2"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/80">
                Secret ballot
              </p>
              <p className="mt-1 text-xs text-netflix-muted">
                Swipe on what you&apos;d watch. We&apos;ll find what you both want.
              </p>
            </motion.div>
          ) : flashOutcome === "maybe" ? (
            <motion.p
              key="maybe"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-1 text-xs text-netflix-muted"
            >
              Neither of you hated it — saved for later.
            </motion.p>
          ) : null}
        </AnimatePresence>
      </div>

      <SwipeableVoteShell
        key={item.movie.id}
        disabled={inputLocked}
        likeLabel="Watch"
        passLabel="Pass"
        className="min-h-0 flex-1 max-sm:rounded-2xl sm:min-h-[28rem]"
        footerClassName="px-0 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-0"
        onVote={(vote) => {
          if (vote === "like") onWatch();
          else onPass();
        }}
        footer={(commit) =>
          hasVoted ? (
            <div className="flex flex-col items-center gap-2 px-5 py-3 sm:px-6 sm:py-4">
              <p className="text-center text-sm text-netflix-muted">
                Waiting for your crew…
              </p>
              {canUndo && onUndo ? (
                <button
                  type="button"
                  disabled={undoing || busy}
                  onClick={onUndo}
                  className="inline-flex items-center gap-1.5 text-xs text-white/55 transition hover:text-white/85 disabled:opacity-50"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  {undoing ? "Undoing…" : "Undo"}
                </button>
              ) : null}
            </div>
          ) : (
            <div className="flex gap-3 px-4 py-3 sm:px-6 sm:py-4">
              <Button
                variant="secondary"
                className="min-h-12 flex-1"
                disabled={busy}
                onClick={() => void commit("pass")}
              >
                <X className="mr-2 size-4" aria-hidden="true" />
                Pass
              </Button>
              <Button
                className="min-h-12 flex-1"
                disabled={busy}
                onClick={() => void commit("like")}
              >
                <Heart className="mr-2 size-4" aria-hidden="true" />
                Watch
              </Button>
            </div>
          )
        }
      >
        <DecisionMovieCard
          movie={item.movie}
          source={item.source}
          metadata={item.metadata}
          addedByUserId={item.addedByUserId}
          showOverview
          compact
        />
      </SwipeableVoteShell>
    </div>
  );
}
