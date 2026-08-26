"use client";

import { ExternalLink } from "lucide-react";
import type { PickableItem } from "@/lib/items/types";
import { productAttrs } from "@/lib/items/pickable";

type DecisionProductCardProps = {
  item: PickableItem;
  compact?: boolean;
};

export function DecisionProductCard({
  item,
  compact = false,
}: DecisionProductCardProps) {
  const attrs = productAttrs(item);
  const brand = attrs.brand;
  const store = attrs.store;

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
            className="absolute inset-0 size-full object-contain p-4"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-6xl opacity-40">
            👟
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/70 to-transparent px-5 pb-5 pt-16">
          {brand ? (
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/60">
              {brand}
            </p>
          ) : null}
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {item.title}
          </h2>
          {store ? (
            <p className="mt-2 text-sm text-netflix-muted">{store}</p>
          ) : null}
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
              Product link
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}
