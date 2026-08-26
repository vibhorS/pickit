"use client";

import { motion } from "framer-motion";
import { PosterImage } from "@/components/ui/poster-image";
import { MOTION } from "@/lib/motion";
import type { Collection } from "@/lib/types";

type MovieNightListSelectionCardProps = {
  collection: Collection;
  movieCount: number;
  posterUrls: string[];
  selected: boolean;
  locked: boolean;
  disabled?: boolean;
  onSelect: () => void;
};

export function MovieNightListSelectionCard({
  collection,
  movieCount,
  posterUrls,
  selected,
  locked,
  disabled = false,
  onSelect,
}: MovieNightListSelectionCardProps) {
  const movieLabel =
    movieCount === 1
      ? collection.itemKind === "product"
        ? "1 sneaker"
        : "1 movie"
      : collection.itemKind === "product"
        ? `${movieCount} sneakers`
        : `${movieCount} movies`;

  return (
    <motion.button
      type="button"
      onClick={onSelect}
      disabled={disabled || locked}
      whileHover={locked ? undefined : { y: -3 }}
      whileTap={locked ? undefined : { scale: 0.99 }}
      transition={{ duration: MOTION.duration, ease: MOTION.ease }}
      className={`group relative min-h-52 w-full overflow-hidden rounded-3xl bg-netflix-surface text-left shadow-[var(--shadow-card)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-netflix-red disabled:cursor-default ${
        selected ? "ring-2 ring-netflix-red" : ""
      }`}
    >
      {posterUrls.length > 0 && (
        <div
          aria-hidden="true"
          className="absolute inset-0 grid grid-cols-3 opacity-80 transition duration-500 group-hover:scale-[1.025] group-hover:opacity-100 sm:grid-cols-6"
        >
          {posterUrls.slice(0, 9).map((posterUrl, index) => (
            <div
              key={`${posterUrl}-${index}`}
              className="min-h-28 overflow-hidden"
            >
              <PosterImage src={posterUrl} alt="" />
            </div>
          ))}
        </div>
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[linear-gradient(0deg,rgba(10,10,10,0.98)_0%,rgba(10,10,10,0.68)_48%,rgba(10,10,10,0.08)_100%)]"
      />

      <div className="relative z-10 flex min-h-52 flex-col justify-end p-6 sm:p-8">
        <div className="flex items-end justify-between gap-5">
          <div className="min-w-0">
            <span aria-hidden="true" className="text-3xl">
              {collection.emoji}
            </span>
            <h2 className="mt-2 truncate text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              {collection.name}
            </h2>
            <p className="mt-2 text-sm font-medium text-white/75">
              <span className="capitalize">{movieLabel}</span>
              {selected ? (
                <>
                  <span aria-hidden="true"> · </span>
                  Your vibe is locked
                </>
              ) : null}
            </p>
          </div>
          {!locked ? (
            <span
              aria-hidden="true"
              className="mb-1 text-2xl text-white/60 transition group-hover:translate-x-1 group-hover:text-white"
            >
              →
            </span>
          ) : null}
        </div>
      </div>
    </motion.button>
  );
}
