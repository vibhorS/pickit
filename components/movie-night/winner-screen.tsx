"use client";

import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { ProviderChips } from "@/components/streaming/provider-chips";
import { PosterImage } from "@/components/ui/poster-image";
import { FadeIn } from "@/components/ui/fade-in";
import { useWatchProviders } from "@/hooks/use-watch-providers";
import {
  displayProviderName,
  expandCrewProviderIds,
  STREAMING_PROVIDER_CATALOG,
} from "@/lib/streaming/provider-catalog";
import type { Movie } from "@/lib/types";
import { useCrewStore } from "@/store/crew-store";

type WinnerScreenProps = {
  movie: Movie;
  onPickAgain: () => void;
  /** When true, skip the shared-match beat (roulette already revealed). */
  fromRoulette?: boolean;
  /** Solo picks skip the "It's a Match" shared reveal. */
  revealMode?: "match" | "direct";
  exitLabel?: string;
};

export function WinnerScreen({
  movie,
  onPickAgain,
  fromRoulette = false,
  revealMode,
  exitLabel = "Done for tonight",
}: WinnerScreenProps) {
  const skipMatch = revealMode === "direct" || fromRoulette;
  const [phase, setPhase] = useState<"match" | "tonight">(
    skipMatch ? "tonight" : "match",
  );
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

  const primaryService = useMemo(() => {
    if (!availability || selectedIds.length === 0) return null;
    const owned = new Set(householdProviderIds);
    const hit = availability.providers.find((p) => owned.has(p.providerId));
    if (!hit) return null;
    return {
      id: hit.providerId,
      name: displayProviderName(hit.providerId, hit.name),
    };
  }, [availability, householdProviderIds, selectedIds.length]);

  const catalogName = primaryService
    ? STREAMING_PROVIDER_CATALOG.find((p) => p.id === primaryService.id)
        ?.shortName ?? primaryService.name
    : null;

  useEffect(() => {
    if (skipMatch || phase !== "match") return undefined;
    const timer = window.setTimeout(() => setPhase("tonight"), 2200);
    return () => window.clearTimeout(timer);
  }, [skipMatch, phase]);

  if (phase === "match") {
    return (
      <div className="mx-auto flex min-h-[70vh] w-full max-w-lg flex-col items-center justify-center px-5 text-center">
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-xs font-semibold uppercase tracking-[0.28em] text-netflix-red"
        >
          It&apos;s a Match
        </motion.p>
        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.15, duration: 0.45 }}
          className="mt-8 aspect-[2/3] w-44 overflow-hidden rounded-2xl shadow-[0_24px_70px_rgba(0,0,0,0.65)] sm:w-52"
        >
          <PosterImage
            src={movie.posterUrl}
            alt={`${movie.title} poster`}
            priority
          />
        </motion.div>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.45 }}
          className="mt-8 text-lg font-medium text-white"
        >
          You both picked this.
        </motion.p>
      </div>
    );
  }

  return (
    <FadeIn className="relative mx-auto min-h-[72vh] w-full max-w-4xl overflow-hidden rounded-[2rem] bg-netflix-surface shadow-[var(--shadow-elevated)]">
      {movie.posterUrl ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 scale-110 bg-cover bg-center opacity-45 blur-xl"
          style={{ backgroundImage: `url(${movie.posterUrl})` }}
        />
      ) : null}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-black via-black/85 to-black/30"
      />

      <div className="relative z-10 flex min-h-[72vh] flex-col items-center justify-end px-5 py-9 text-center sm:px-10 sm:py-12">
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45 }}
          className="aspect-[2/3] w-44 overflow-hidden rounded-2xl shadow-[0_24px_70px_rgba(0,0,0,0.65)] sm:w-52"
        >
          <PosterImage
            src={movie.posterUrl}
            alt={`${movie.title} poster`}
            priority
          />
        </motion.div>

        <p className="mt-7 text-xs font-semibold uppercase tracking-[0.24em] text-netflix-red">
          Tonight&apos;s movie
        </p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight text-white sm:text-5xl">
          {movie.title}
        </h1>
        {movie.year > 0 ? (
          <p className="mt-2 text-sm text-white/60">{movie.year}</p>
        ) : null}

        <div className="mt-6 w-full max-w-sm">
          {!availability && isRefreshing ? (
            <p className="text-sm text-netflix-muted">Checking where to watch…</p>
          ) : catalogName ? (
            <p className="text-base font-medium text-white">
              Available on {catalogName}
            </p>
          ) : (
            <ProviderChips
              availability={availability}
              householdProviderIds={householdProviderIds}
              onlyHousehold
              className="items-center"
            />
          )}
        </div>

        <div className="mt-8 grid w-full max-w-md gap-3">
          {catalogName ? (
            <a
              href={`https://www.google.com/search?q=${encodeURIComponent(`${movie.title} ${movie.year} watch on ${catalogName}`)}`}
              target="_blank"
              rel="noreferrer"
              className="btn-primary min-h-12 w-full"
            >
              Watch on {catalogName} →
            </a>
          ) : (
            <a
              href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${movie.title} ${movie.year} official trailer`)}`}
              target="_blank"
              rel="noreferrer"
              className="btn-primary min-h-12 w-full"
            >
              ▶ Watch trailer
            </a>
          )}
          <button
            type="button"
            onClick={onPickAgain}
            className="btn-ghost min-h-11 w-full"
          >
            {exitLabel}
          </button>
        </div>
      </div>
    </FadeIn>
  );
}
