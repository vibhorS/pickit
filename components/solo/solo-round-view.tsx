"use client";

import { Heart, HelpCircle, X } from "lucide-react";
import { DecisionMovieCard } from "@/components/movie-night/decision-movie-card";
import { SwipeableVoteShell } from "@/components/rating/swipeable-vote-shell";
import { Button } from "@/components/ui/button";
import type { CollectionMovie } from "@/lib/services/movie-service";

type SoloRoundViewProps = {
  item: CollectionMovie;
  busy?: boolean;
  deckSize?: number | null;
  onWatch: () => void;
  onPass: () => void;
  onMaybe: () => void;
};

export function SoloRoundView({
  item,
  busy = false,
  deckSize = null,
  onWatch,
  onPass,
  onMaybe,
}: SoloRoundViewProps) {
  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col overflow-hidden">
      <div className="shrink-0 px-1 pb-2 pt-1 text-center">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-netflix-muted">
          Just me
        </p>
        {deckSize != null && deckSize > 0 ? (
          <p className="mt-1 text-[0.7rem] text-netflix-muted/80">
            {deckSize === 1 ? "1 movie" : `${deckSize} movies`}
          </p>
        ) : null}
      </div>

      <SwipeableVoteShell
        key={item.movie.id}
        disabled={busy}
        likeLabel="Watch"
        passLabel="Pass"
        className="min-h-0 flex-1 max-sm:rounded-2xl sm:min-h-[28rem]"
        footerClassName="px-0 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-0"
        onVote={(vote) => {
          if (vote === "like") onWatch();
          else onPass();
        }}
        footer={(commit) => (
          <div className="flex gap-2 px-4 py-3 sm:gap-3 sm:px-6 sm:py-4">
            <Button
              variant="secondary"
              className="min-h-12 flex-1"
              disabled={busy}
              onClick={() => void commit("pass")}
            >
              <X className="mr-1.5 size-4" aria-hidden="true" />
              Pass
            </Button>
            <Button
              variant="ghost"
              className="min-h-12 shrink-0 px-3"
              disabled={busy}
              onClick={onMaybe}
              aria-label="Maybe"
            >
              <HelpCircle className="size-4" aria-hidden="true" />
            </Button>
            <Button
              className="min-h-12 flex-1"
              disabled={busy}
              onClick={() => void commit("like")}
            >
              <Heart className="mr-1.5 size-4" aria-hidden="true" />
              Watch
            </Button>
          </div>
        )}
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
