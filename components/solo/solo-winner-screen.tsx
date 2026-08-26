"use client";

import { motion } from "framer-motion";
import { PosterImage } from "@/components/ui/poster-image";
import { FadeIn } from "@/components/ui/fade-in";
import type { PickableItem } from "@/lib/items/types";
import { productAttrs } from "@/lib/items/pickable";

type SoloWinnerScreenProps = {
  item: PickableItem;
  onAgain: () => void;
};

export function SoloWinnerScreen({ item, onAgain }: SoloWinnerScreenProps) {
  if (item.kind === "product") {
    const attrs = productAttrs(item);
    return (
      <FadeIn className="relative mx-auto min-h-[70vh] w-full max-w-lg overflow-hidden rounded-[2rem] bg-netflix-surface px-5 py-10 text-center shadow-[var(--shadow-elevated)]">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-netflix-red">
          Your pick
        </p>
        <div className="mx-auto mt-8 flex aspect-square w-56 items-center justify-center overflow-hidden rounded-2xl bg-black/30 sm:w-64">
          {item.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.imageUrl}
              alt=""
              className="size-full object-contain p-4"
            />
          ) : (
            <span className="text-6xl opacity-50">👟</span>
          )}
        </div>
        {attrs.brand ? (
          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-white/55">
            {attrs.brand}
          </p>
        ) : null}
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          {item.title}
        </h1>
        <div className="mt-8 grid gap-3">
          {item.primaryUrl ? (
            <a
              href={item.primaryUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-primary min-h-12 w-full"
            >
              View sneaker →
            </a>
          ) : null}
          <button type="button" onClick={onAgain} className="btn-ghost min-h-11 w-full">
            Pick again
          </button>
        </div>
      </FadeIn>
    );
  }

  // Movie winner — reuse visual language without streaming when we only have PickableItem.
  // Full WinnerScreen is used when CollectionMovie is available.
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
