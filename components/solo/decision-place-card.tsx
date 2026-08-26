"use client";

import { ExternalLink, MapPin } from "lucide-react";
import type { PickableItem } from "@/lib/items/types";
import {
  placeAttrs,
  placeCuisineLabel,
  placeLocality,
} from "@/lib/items/pickable";

type DecisionPlaceCardProps = {
  item: PickableItem;
  compact?: boolean;
};

export function DecisionPlaceCard({
  item,
  compact = false,
}: DecisionPlaceCardProps) {
  const attrs = placeAttrs(item);
  const locality = placeLocality(item);
  const cuisine = placeCuisineLabel(item);
  const price = attrs.priceLevel || attrs.priceText;
  const rating =
    attrs.rating != null && attrs.rating !== ""
      ? String(attrs.rating)
      : undefined;

  return (
    <div
      className={`flex h-full min-h-0 flex-col overflow-hidden bg-netflix-surface ${
        compact ? "rounded-2xl" : "rounded-3xl"
      }`}
    >
      <div className="relative min-h-0 flex-1 bg-black/40">
        {item.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.imageUrl}
            alt=""
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-6xl opacity-40">
            🍽️
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/75 to-transparent px-5 pb-5 pt-20">
          {cuisine ? (
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/60">
              {cuisine}
            </p>
          ) : null}
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {item.title}
          </h2>
          {locality ? (
            <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-netflix-muted">
              <MapPin className="size-3.5" aria-hidden="true" />
              {locality}
            </p>
          ) : null}
          {(price || rating) && (
            <p className="mt-2 text-sm text-white/70">
              {[price, rating ? `★ ${rating}` : null].filter(Boolean).join(" · ")}
            </p>
          )}
          {item.primaryUrl ? (
            <a
              href={item.primaryUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 text-xs text-white/55 transition hover:text-white"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => event.stopPropagation()}
            >
              <ExternalLink className="size-3.5" aria-hidden="true" />
              View listing
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}
