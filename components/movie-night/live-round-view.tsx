"use client";

import { Heart, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { DecisionMovieCard } from "@/components/movie-night/decision-movie-card";
import { SwipeableVoteShell } from "@/components/rating/swipeable-vote-shell";
import { Button } from "@/components/ui/button";
import type { CollectionMovie } from "@/lib/services/movie-service";
import type { MovieNightLastOutcome } from "@/lib/movie-night/live/types";

type LiveRoundViewProps = {
  item: CollectionMovie;
  hasVoted: boolean;
  busy: boolean;
  flashOutcome: MovieNightLastOutcome | null;
  vibeLabel?: string | null;
  onWatch: () => void;
  onPass: () => void;
};

export function LiveRoundView({
  item,
  hasVoted,
  busy,
  flashOutcome,
  vibeLabel = null,
  onWatch,
  onPass,
}: LiveRoundViewProps) {
  const inputLocked = hasVoted || busy;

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
        <AnimatePresence mode="wait">
          {flashOutcome === "maybe" ? (
            <motion.p
              key="maybe"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-1 text-xs text-netflix-muted"
            >
              Added to the Maybe pile.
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
            <p className="px-5 py-4 text-center text-sm text-netflix-muted sm:px-6">
              Waiting for your crew…
            </p>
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
