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
  onWatch: () => void;
  onPass: () => void;
};

export function LiveRoundView({
  item,
  hasVoted,
  busy,
  flashOutcome,
  onWatch,
  onPass,
}: LiveRoundViewProps) {
  const inputLocked = hasVoted || busy;

  return (
    <div className="mx-auto w-full max-w-3xl">
      <AnimatePresence mode="wait">
        {flashOutcome === "maybe" ? (
          <motion.p
            key="maybe"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mb-4 text-center text-sm text-netflix-muted"
          >
            Added to the Maybe pile.
          </motion.p>
        ) : null}
      </AnimatePresence>

      <SwipeableVoteShell
        key={item.movie.id}
        disabled={inputLocked}
        likeLabel="Watch"
        passLabel="Pass"
        onVote={(vote) => {
          if (vote === "like") onWatch();
          else onPass();
        }}
        footer={(commit) =>
          hasVoted ? (
            <p className="px-5 pb-5 text-center text-sm text-netflix-muted sm:px-6 sm:pb-6">
              Waiting for your crew…
            </p>
          ) : (
            <div className="flex flex-col gap-3 px-5 pb-5 sm:flex-row sm:px-6 sm:pb-6">
              <Button
                variant="secondary"
                className="w-full sm:flex-1"
                disabled={busy}
                onClick={() => void commit("pass")}
              >
                <X className="mr-2 size-4" aria-hidden="true" />
                Pass
              </Button>
              <Button
                className="w-full sm:flex-1"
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
        />
      </SwipeableVoteShell>
    </div>
  );
}
