"use client";

import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ItemKind } from "@/lib/items/types";

type NewListDialogProps = {
  open: boolean;
  onClose: () => void;
  onCreate: (kind: ItemKind) => void;
};

export function NewListDialog({ open, onClose, onCreate }: NewListDialogProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:items-center sm:pb-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-list-title"
        className="w-full max-w-md rounded-2xl border border-white/10 bg-netflix-dark p-5 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-netflix-red">
          New list
        </p>
        <h3 id="new-list-title" className="mt-2 text-xl font-semibold text-white">
          What kind of list?
        </h3>
        <p className="mt-2 text-sm text-netflix-muted">
          Each list holds one type of item.
        </p>
        <div className="mt-5 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => onCreate("movie")}
            className="flex min-h-14 items-center gap-3 rounded-2xl bg-white/[0.05] px-4 py-3 text-left transition hover:bg-white/[0.08]"
          >
            <span className="text-2xl" aria-hidden="true">
              🎬
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold text-white">
                Movie list
              </span>
              <span className="block text-xs text-netflix-muted">
                Films and shows to watch
              </span>
            </span>
            <ArrowRight className="size-4 text-netflix-muted" />
          </button>
          <button
            type="button"
            onClick={() => onCreate("product")}
            className="flex min-h-14 items-center gap-3 rounded-2xl bg-white/[0.05] px-4 py-3 text-left transition hover:bg-white/[0.08]"
          >
            <span className="text-2xl" aria-hidden="true">
              👟
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold text-white">
                Sneaker list
              </span>
              <span className="block text-xs text-netflix-muted">
                Products you&apos;re considering
              </span>
            </span>
            <ArrowRight className="size-4 text-netflix-muted" />
          </button>
        </div>
        <Button variant="ghost" className="mt-4 w-full" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
