"use client";

import { Heart, HelpCircle, X } from "lucide-react";
import { DecisionMovieCard } from "@/components/movie-night/decision-movie-card";
import { DecisionPlaceCard } from "@/components/solo/decision-place-card";
import { SwipeableVoteShell } from "@/components/rating/swipeable-vote-shell";
import { Button } from "@/components/ui/button";
import {
  passChoiceLabel,
  positiveChoiceLabel,
  supportsMaybeChoice,
} from "@/lib/items/pickable";
import type { PickableItem } from "@/lib/items/types";
import type { CollectionMovie } from "@/lib/services/movie-service";

type SoloRoundViewProps = {
  item: PickableItem;
  movieItem?: CollectionMovie;
  busy?: boolean;
  deckSize?: number | null;
  onWant: () => void;
  onPass: () => void;
  onMaybe: () => void;
};

export function SoloRoundView({
  item,
  movieItem,
  busy = false,
  deckSize = null,
  onWant,
  onPass,
  onMaybe,
}: SoloRoundViewProps) {
  const wantLabel = positiveChoiceLabel(item.kind);
  const passLabel = passChoiceLabel(item.kind);
  const showMaybe = supportsMaybeChoice(item.kind);
  const contextLabel =
    item.kind === "place" ? "Just me · Restaurants" : "Just me";

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col overflow-hidden">
      <div className="shrink-0 px-1 pb-2 pt-1 text-center">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-netflix-muted">
          {contextLabel}
        </p>
        {deckSize != null && deckSize > 0 ? (
          <p className="mt-1 text-[0.7rem] text-netflix-muted/80">
            {deckSize === 1
              ? item.kind === "place"
                ? "1 place"
                : "1 movie"
              : item.kind === "place"
                ? `${deckSize} places`
                : `${deckSize} movies`}
          </p>
        ) : null}
      </div>

      <SwipeableVoteShell
        key={item.id}
        disabled={busy}
        likeLabel={wantLabel}
        passLabel={passLabel}
        className="min-h-0 flex-1 max-sm:rounded-2xl sm:min-h-[28rem]"
        footerClassName="px-0 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-0"
        onVote={(vote) => {
          if (vote === "like") onWant();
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
              {passLabel}
            </Button>
            {showMaybe ? (
              <Button
                variant="ghost"
                className="min-h-12 shrink-0 px-3"
                disabled={busy}
                onClick={onMaybe}
                aria-label="Maybe"
              >
                <HelpCircle className="size-4" aria-hidden="true" />
              </Button>
            ) : null}
            <Button
              className={`min-h-12 flex-1 ${showMaybe ? "" : "sm:max-w-none"}`}
              disabled={busy}
              onClick={() => void commit("like")}
            >
              <Heart className="mr-1.5 size-4" aria-hidden="true" />
              {wantLabel}
            </Button>
          </div>
        )}
      >
        {item.kind === "place" ? (
          <DecisionPlaceCard item={item} compact />
        ) : movieItem ? (
          <DecisionMovieCard
            movie={movieItem.movie}
            source={movieItem.source}
            metadata={movieItem.metadata}
            addedByUserId={movieItem.addedByUserId}
            showOverview
            compact
          />
        ) : (
          <DecisionPlaceCard item={item} compact />
        )}
      </SwipeableVoteShell>
    </div>
  );
}
