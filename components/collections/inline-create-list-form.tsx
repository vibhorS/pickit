"use client";

import { useState } from "react";
import type { ListScope } from "@/lib/collections/list-scope";
import type { ItemKind } from "@/lib/items/types";
import { defaultEmojiForKind } from "@/lib/items/types";
import { useCrewStore } from "@/store/crew-store";
import { ListScopePicker } from "@/components/collections/list-scope-picker";

type InlineCreateListFormProps = {
  itemKind: ItemKind;
  defaultName?: string;
  onCreate: (input: {
    name: string;
    emoji: string;
    scope: ListScope;
    itemKind: ItemKind;
  }) => void;
  onCancel: () => void;
};

export function InlineCreateListForm({
  itemKind,
  defaultName = "",
  onCreate,
  onCancel,
}: InlineCreateListFormProps) {
  const crew = useCrewStore((state) => state.crew);
  const [name, setName] = useState(defaultName);
  const [emoji, setEmoji] = useState(defaultEmojiForKind(itemKind));
  const [scope, setScope] = useState<ListScope>("personal");

  function handleSubmit() {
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
    <div className="rounded-2xl bg-white/[0.035] p-4">
      <p className="text-sm font-semibold text-white">Create new list</p>
      <div className="mt-3 flex gap-2">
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
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={onCancel} className="btn-ghost flex-1">
          Cancel
        </button>
        <button
          type="button"
          disabled={!name.trim()}
          onClick={handleSubmit}
          className="btn-secondary flex-1"
        >
          Create
        </button>
      </div>
    </div>
  );
}
