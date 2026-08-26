"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { ListScope } from "@/lib/collections/list-scope";
import type { ItemKind } from "@/lib/items/types";
import { defaultEmojiForKind } from "@/lib/items/types";
import { useCrewStore } from "@/store/crew-store";
import { ListScopePicker } from "@/components/collections/list-scope-picker";

type CreateListFormDialogProps = {
  open: boolean;
  itemKind: ItemKind;
  onClose: () => void;
  onCreate: (input: {
    name: string;
    emoji: string;
    scope: ListScope;
    itemKind: ItemKind;
  }) => void;
};

export function CreateListFormDialog({
  open,
  itemKind,
  onClose,
  onCreate,
}: CreateListFormDialogProps) {
  const crew = useCrewStore((state) => state.crew);
  const [name, setName] = useState(
    itemKind === "place" ? "Restaurants to Try" : "New List",
  );
  const [emoji, setEmoji] = useState(defaultEmojiForKind(itemKind));
  const [scope, setScope] = useState<ListScope>("personal");

  if (!open) return null;

  function handleCreate() {
    const trimmed = name.trim();
    if (!trimmed) return;
    onCreate({
      name: trimmed,
      emoji: emoji.trim() || defaultEmojiForKind(itemKind),
      scope,
      itemKind,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:items-center sm:pb-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-list-form-title"
        className="w-full max-w-md rounded-2xl border border-white/10 bg-netflix-dark p-5 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-netflix-red">
          New list
        </p>
        <h3 id="create-list-form-title" className="mt-2 text-xl font-semibold text-white">
          {itemKind === "place" ? "Restaurant list" : "Movie list"}
        </h3>
        <div className="mt-4 flex gap-2">
          <input
            value={emoji}
            onChange={(event) => setEmoji(event.target.value.slice(0, 4))}
            aria-label="List emoji"
            className="w-14 rounded-xl bg-black/30 px-2 py-2.5 text-center text-lg outline-none focus:ring-2 focus:ring-netflix-red/50"
          />
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="List name"
            aria-label="List name"
            className="min-w-0 flex-1 rounded-xl bg-black/30 px-3 py-2.5 text-sm outline-none placeholder:text-netflix-muted focus:ring-2 focus:ring-netflix-red/50"
          />
        </div>
        <div className="mt-4">
          <ListScopePicker
            value={scope}
            onChange={setScope}
            crewName={crew?.name}
          />
        </div>
        <div className="mt-5 flex gap-2">
          <Button variant="ghost" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="flex-1"
            disabled={!name.trim()}
            onClick={handleCreate}
          >
            Create list
          </Button>
        </div>
      </div>
    </div>
  );
}
