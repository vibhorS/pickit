"use client";

import { useMemo, useState } from "react";
import { Star } from "lucide-react";
import { RecommendationContext } from "@/components/recommendation/recommendation-context";
import { ProviderChips } from "@/components/streaming/provider-chips";
import { PosterImage } from "@/components/ui/poster-image";
import { useWatchProviders } from "@/hooks/use-watch-providers";
import { expandCrewProviderIds } from "@/lib/streaming/provider-catalog";
import type {
  Movie,
  RecommendationMetadata,
  RecommendationSource,
} from "@/lib/types";
import { useCollaborationStore } from "@/store/collaboration-store";
import { useCrewStore } from "@/store/crew-store";

type DecisionMovieCardProps = {
  movie: Movie;
  source?: RecommendationSource;
  metadata?: RecommendationMetadata;
  addedByUserId?: string;
  showOverview?: boolean;
  /** Compact viewport-locked decision layout (mobile Movie Night). */
  compact?: boolean;
};

function formatRuntime(minutes: number): string | null {
  if (!minutes || minutes <= 0) return null;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

function MovieNightStreamingAvailability({
  movie,
  compact = false,
}: {
  movie: Movie;
  compact?: boolean;
}) {
  const crew = useCrewStore((state) => state.crew);
  const selectedIds = crew?.streamingServices ?? [];
  const householdProviderIds = useMemo(
    () => expandCrewProviderIds(selectedIds),
    [selectedIds],
  );
  const refs = useMemo(
    () => [
      {
        id: movie.id,
        mediaType:
          movie.mediaType === "tv" ? ("tv" as const) : ("movie" as const),
      },
    ],
    [movie.id, movie.mediaType],
  );
  const { get, isRefreshing } = useWatchProviders(refs);
  const availability = get(movie.id);

  return (
    <div
      className={
        compact
          ? "rounded-lg bg-white/[0.04] px-3 py-2.5"
          : "rounded-xl bg-white/[0.04] px-4 py-4"
      }
    >
      <p className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-netflix-muted/75">
        Where to watch
      </p>
      <div className="mt-1.5">
        {!availability && isRefreshing ? (
          <p className="text-sm text-netflix-muted">Checking availability…</p>
        ) : !availability ? (
          <p className="text-sm text-netflix-muted">
            Currently unavailable to stream
          </p>
        ) : selectedIds.length === 0 ? (
          <p className="text-sm text-netflix-muted">
            Set your Crew streaming services to see where to watch.
          </p>
        ) : (
          <ProviderChips
            availability={availability}
            householdProviderIds={householdProviderIds}
            onlyHousehold
          />
        )}
      </div>
    </div>
  );
}

function OverviewBlock({
  overview,
  compact,
}: {
  overview: string;
  compact: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const text = overview || "No overview available.";

  if (!compact) {
    return (
      <p className="text-sm leading-relaxed text-netflix-muted">{text}</p>
    );
  }

  return (
    <div className="min-h-0">
      <div
        className={
          expanded
            ? "max-h-[22vh] overflow-y-auto overscroll-contain touch-pan-y pr-1"
            : ""
        }
      >
        <p
          className={`text-sm leading-snug text-netflix-muted ${
            expanded ? "" : "line-clamp-3"
          }`}
        >
          {text}
        </p>
      </div>
      <button
        type="button"
        className="mt-1 text-xs font-medium text-white/80 underline-offset-2 hover:underline"
        onClick={(event) => {
          event.stopPropagation();
          setExpanded((value) => !value);
        }}
        onPointerDown={(event) => event.stopPropagation()}
      >
        {expanded ? "Less ▴" : "More ▾"}
      </button>
    </div>
  );
}

export function DecisionMovieCard({
  movie,
  source,
  metadata,
  addedByUserId,
  showOverview = false,
  compact = false,
}: DecisionMovieCardProps) {
  const activeUserId = useCollaborationStore((state) => state.activeUserId);
  const addedByUser = useCollaborationStore((state) =>
    state.users.find((user) => user.id === addedByUserId),
  );
  const runtime = formatRuntime(movie.runtime);
  const year = movie.year > 0 ? String(movie.year) : null;
  const rating = movie.rating > 0 ? movie.rating.toFixed(1) : null;

  if (compact) {
    return (
      <div className="relative flex h-full min-h-0 flex-col overflow-hidden">
        {movie.posterUrl ? (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-cover bg-center opacity-40"
            style={{ backgroundImage: `url(${movie.posterUrl})` }}
          />
        ) : null}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-netflix-surface via-netflix-surface/95 to-black/50"
        />

        <div className="relative flex min-h-0 flex-1 flex-col gap-2.5 px-4 pb-2 pt-3 sm:flex-row sm:items-end sm:gap-6 sm:px-6 sm:pt-6">
          <div className="mx-auto w-[min(28vw,6.75rem)] shrink-0 overflow-hidden rounded-xl shadow-[var(--shadow-elevated)] sm:mx-0 sm:w-40 md:w-44">
            <div className="aspect-[2/3]">
              <PosterImage
                src={movie.posterUrl}
                alt={`${movie.title} poster`}
                priority
              />
            </div>
          </div>

          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-hidden">
            <div className="shrink-0">
              <h2 className="text-xl font-bold tracking-tight text-white sm:text-3xl">
                {movie.title}
              </h2>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-netflix-muted">
                {year ? <span>{year}</span> : null}
                {year && rating ? (
                  <span aria-hidden="true" className="text-white/30">
                    ·
                  </span>
                ) : null}
                {rating ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                    <Star
                      aria-hidden="true"
                      className="size-3.5 fill-current"
                      strokeWidth={0}
                    />
                    {rating}
                  </span>
                ) : null}
                {runtime ? (
                  <>
                    <span aria-hidden="true" className="text-white/30">
                      ·
                    </span>
                    <span>{runtime}</span>
                  </>
                ) : null}
              </p>
              {movie.genres.length > 0 ? (
                <p className="mt-1 line-clamp-1 text-xs text-netflix-muted/85 sm:text-sm">
                  {movie.genres.join(" · ")}
                </p>
              ) : null}
            </div>

            <div className="shrink-0">
              <MovieNightStreamingAvailability movie={movie} compact />
            </div>

            {showOverview ? (
              <div className="min-h-0 shrink">
                <OverviewBlock overview={movie.overview} compact />
              </div>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  const meta = [
    year,
    runtime,
    rating ? `TMDb ${rating}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="relative overflow-hidden">
      {movie.posterUrl && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${movie.posterUrl})` }}
        />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-netflix-surface via-netflix-surface/92 to-black/55"
      />

      <div className="relative flex flex-col gap-7 px-5 pb-2 pt-8 sm:flex-row sm:items-end sm:gap-8 sm:px-8 sm:pt-12">
        <div className="mx-auto w-40 shrink-0 overflow-hidden rounded-xl shadow-[var(--shadow-elevated)] sm:mx-0 sm:w-44">
          <div className="aspect-[2/3]">
            <PosterImage
              src={movie.posterUrl}
              alt={`${movie.title} poster`}
              priority
            />
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-3.5 pb-1">
          <div>
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {movie.title}
            </h2>
            <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm text-netflix-muted">
              {year ? <span>{year}</span> : null}
              {year && rating ? (
                <span aria-hidden="true" className="text-white/30">
                  ·
                </span>
              ) : null}
              {rating ? (
                <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                  <Star
                    aria-hidden="true"
                    className="size-3.5 fill-current"
                    strokeWidth={0}
                  />
                  {rating}
                </span>
              ) : meta ? (
                <span>{meta}</span>
              ) : null}
              {runtime ? (
                <>
                  <span aria-hidden="true" className="text-white/30">
                    ·
                  </span>
                  <span>{runtime}</span>
                </>
              ) : null}
            </p>
          </div>

          {movie.genres.length > 0 && (
            <p className="text-sm text-netflix-muted/85">
              {movie.genres.join(" · ")}
            </p>
          )}

          <MovieNightStreamingAvailability movie={movie} />

          {showOverview && (
            <OverviewBlock overview={movie.overview} compact={false} />
          )}

          {source && (
            <RecommendationContext
              metadata={metadata}
              source={source}
              variant="movie-night"
            />
          )}
          {addedByUserId && (
            <p className="text-xs text-netflix-muted/65">
              Added by{" "}
              {addedByUserId === activeUserId
                ? "you"
                : addedByUser?.name ?? "a member"}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

type CelebrationProps = {
  movie: Movie;
  onHome: () => void;
  onPickAgain: () => void;
};

/** @deprecated Prefer WinnerScreen — kept for any legacy imports. */
export function MovieNightCelebration({
  movie,
  onHome,
  onPickAgain,
}: CelebrationProps) {
  const runtime = formatRuntime(movie.runtime);

  return (
    <div className="relative mx-auto w-full max-w-2xl overflow-hidden rounded-3xl">
      {movie.posterUrl && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 scale-110 bg-cover bg-center opacity-40 blur-2xl"
          style={{ backgroundImage: `url(${movie.posterUrl})` }}
        />
      )}
      <div className="relative px-5 py-8 sm:px-10 sm:py-12">
        <div className="mx-auto flex max-w-sm flex-col items-center text-center">
          <div className="aspect-[2/3] w-48 overflow-hidden rounded-2xl shadow-[var(--shadow-elevated)] sm:w-56">
            <PosterImage
              src={movie.posterUrl}
              alt={`${movie.title} poster`}
              priority
            />
          </div>

          <p aria-hidden="true" className="mt-8 text-4xl">
            🎉
          </p>
          <h2 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Enjoy your movie night!
          </h2>
          <p className="mt-3 text-xl font-semibold text-white">{movie.title}</p>
          {runtime && (
            <p className="mt-1 text-sm text-netflix-muted">{runtime}</p>
          )}

          <div className="mt-8 w-full">
            <MovieNightStreamingAvailability movie={movie} />
          </div>

          <button type="button" onClick={onHome} className="btn-primary mt-8 w-full">
            Back Home
          </button>
          <button
            type="button"
            onClick={onPickAgain}
            className="btn-ghost mt-2 w-full"
          >
            Pick Again
          </button>
        </div>
      </div>
    </div>
  );
}
