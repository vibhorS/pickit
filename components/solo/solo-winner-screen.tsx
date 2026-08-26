"use client";

import { MapPin } from "lucide-react";
import { motion } from "framer-motion";
import { PosterImage } from "@/components/ui/poster-image";
import { FadeIn } from "@/components/ui/fade-in";
import type { PickableItem } from "@/lib/items/types";
import {
  placeAttrs,
  placeCuisineLabel,
  placeLocality,
} from "@/lib/items/pickable";

type SoloWinnerScreenProps = {
  item: PickableItem;
  onAgain: () => void;
};

export function SoloWinnerScreen({ item, onAgain }: SoloWinnerScreenProps) {
  if (item.kind === "place") {
    const attrs = placeAttrs(item);
    const locality = placeLocality(item);
    const cuisine = placeCuisineLabel(item);
    const link = item.primaryUrl || attrs.mapsUrl;

    return (
      <FadeIn className="relative mx-auto min-h-[70vh] w-full max-w-lg overflow-hidden rounded-[2rem] bg-netflix-surface px-5 py-10 text-center shadow-[var(--shadow-elevated)]">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-netflix-red">
          Tonight&apos;s pick
        </p>
        <div className="mx-auto mt-8 flex aspect-[4/3] w-full max-w-sm items-center justify-center overflow-hidden rounded-2xl bg-black/30">
          {item.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.imageUrl}
              alt=""
              className="size-full object-cover"
            />
          ) : (
            <span className="text-6xl opacity-50">🍽️</span>
          )}
        </div>
        {cuisine ? (
          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-white/55">
            {cuisine}
          </p>
        ) : null}
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          {item.title}
        </h1>
        {locality ? (
          <p className="mt-3 inline-flex items-center justify-center gap-1.5 text-sm text-netflix-muted">
            <MapPin className="size-4" aria-hidden="true" />
            {locality}
          </p>
        ) : null}
        <div className="mt-8 grid gap-3">
          {link ? (
            <a
              href={link}
              target="_blank"
              rel="noreferrer"
              className="btn-primary min-h-12 w-full"
            >
              Open location →
            </a>
          ) : null}
          <button type="button" onClick={onAgain} className="btn-ghost min-h-11 w-full">
            Start over
          </button>
        </div>
      </FadeIn>
    );
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-5 text-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="aspect-[2/3] w-44 overflow-hidden rounded-2xl shadow-[0_24px_70px_rgba(0,0,0,0.65)]"
      >
        <PosterImage src={item.imageUrl} alt={item.title} priority />
      </motion.div>
      <p className="mt-7 text-xs font-semibold uppercase tracking-[0.24em] text-netflix-red">
        Tonight&apos;s movie
      </p>
      <h1 className="mt-2 text-3xl font-bold text-white">{item.title}</h1>
      <button type="button" onClick={onAgain} className="btn-ghost mt-8 min-h-11">
        Pick again
      </button>
    </div>
  );
}
