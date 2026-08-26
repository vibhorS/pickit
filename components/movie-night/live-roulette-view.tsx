"use client";

import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { PosterImage } from "@/components/ui/poster-image";
import type { Movie } from "@/lib/types";

type LiveRouletteViewProps = {
  movies: Movie[];
  seed: number;
  startedAt: string;
  winnerId: string;
  onComplete: () => void;
  introTitle?: string;
  introSubtitle?: string;
};

const INTRO_MS = 1600;
const SPIN_MS = 4500;

function seededIndex(seed: number, length: number): number {
  if (length <= 0) return 0;
  return Math.abs(seed) % length;
}

export function LiveRouletteView({
  movies,
  seed,
  startedAt,
  winnerId,
  onComplete,
  introTitle = "We couldn't agree.",
  introSubtitle = "Let's leave it to fate.",
}: LiveRouletteViewProps) {
  const [phase, setPhase] = useState<"intro" | "spin">("intro");
  const [tick, setTick] = useState(0);
  const winnerIndex = useMemo(() => {
    const fromId = movies.findIndex((movie) => movie.id === winnerId);
    if (fromId >= 0) return fromId;
    return seededIndex(seed, movies.length);
  }, [movies, seed, winnerId]);

  useEffect(() => {
    const timer = window.setTimeout(() => setPhase("spin"), INTRO_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const spinStartedAt = useMemo(() => {
    const base = new Date(startedAt).getTime();
    return Number.isNaN(base) ? Date.now() : base + INTRO_MS;
  }, [startedAt]);

  const elapsed = Date.now() - spinStartedAt;
  const remaining = Math.max(0, SPIN_MS - elapsed);

  useEffect(() => {
    if (phase !== "spin") return undefined;
    const timer = window.setTimeout(() => onComplete(), remaining);
    return () => window.clearTimeout(timer);
  }, [onComplete, phase, remaining]);

  useEffect(() => {
    if (phase !== "spin") return undefined;
    const interval = window.setInterval(() => setTick((n) => n + 1), 120);
    return () => window.clearInterval(interval);
  }, [phase]);

  if (phase === "intro") {
    return (
      <div className="mx-auto flex min-h-[60vh] w-full max-w-lg flex-col items-center justify-center px-5 text-center">
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-2xl font-semibold tracking-tight text-white"
        >
          {introTitle}
        </motion.p>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.35 }}
          className="mt-3 text-sm text-netflix-muted"
        >
          {introSubtitle}
        </motion.p>
      </div>
    );
  }

  const progress = Math.min(1, (SPIN_MS - remaining + tick * 0) / SPIN_MS);
  const flashIndex =
    progress >= 1
      ? winnerIndex
      : seededIndex(
          seed +
            Math.floor((Date.now() - spinStartedAt) / 90),
          movies.length,
        );
  const current = movies[flashIndex] ?? movies[winnerIndex];

  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-lg flex-col items-center justify-center px-5 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-netflix-muted">
        Roulette
      </p>
      <motion.div
        key={current?.id ?? "empty"}
        initial={{ opacity: 0.4, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.12 }}
        className="mt-8 w-48 overflow-hidden rounded-2xl shadow-[var(--shadow-elevated)]"
      >
        {current ? (
          <PosterImage
            src={current.posterUrl ?? ""}
            alt={current.title}
            className="aspect-[2/3] w-full object-cover"
          />
        ) : null}
      </motion.div>
      <p className="mt-6 text-2xl font-bold text-white">
        {progress >= 1 ? current?.title : "Spinning…"}
      </p>
    </div>
  );
}
