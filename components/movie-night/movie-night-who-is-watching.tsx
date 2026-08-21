"use client";

import { Button } from "@/components/ui/button";

export type WhoIsWatchingMember = {
  userId: string;
  displayName: string;
};

type MovieNightWhoIsWatchingProps = {
  members: WhoIsWatchingMember[];
  selectedIds: string[];
  currentUserId: string;
  busy?: boolean;
  error?: string | null;
  onToggle: (userId: string) => void;
  onStart: () => void;
  onCancel?: () => void;
};

export function MovieNightWhoIsWatching({
  members,
  selectedIds,
  currentUserId,
  busy = false,
  error = null,
  onToggle,
  onStart,
  onCancel,
}: MovieNightWhoIsWatchingProps) {
  const selected = new Set(selectedIds);

  return (
    <div className="mx-auto w-full max-w-md px-1 pb-16">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-netflix-red">
        Movie Night
      </p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-white">
        Who&apos;s watching?
      </h1>
      <p className="mt-2 text-sm text-netflix-muted">
        Choose who&apos;s in for tonight. Your Crew stays the same.
      </p>

      <ul className="mt-8 space-y-2">
        {members.map((member) => {
          const isSelf = member.userId === currentUserId;
          const isOn = selected.has(member.userId);
          return (
            <li key={member.userId}>
              <button
                type="button"
                disabled={busy || isSelf}
                onClick={() => onToggle(member.userId)}
                className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-left transition ${
                  isOn
                    ? "bg-netflix-red/15 ring-1 ring-netflix-red/45"
                    : "bg-white/[0.04] hover:bg-white/[0.07]"
                } disabled:opacity-100`}
              >
                <span
                  className={`flex size-5 items-center justify-center rounded-full border text-[0.65rem] ${
                    isOn
                      ? "border-netflix-red bg-netflix-red text-white"
                      : "border-white/25 text-transparent"
                  }`}
                  aria-hidden="true"
                >
                  ●
                </span>
                <span className="min-w-0 flex-1 truncate text-base font-medium text-white">
                  {member.displayName}
                  {isSelf ? (
                    <span className="ml-2 text-xs font-normal text-netflix-muted">
                      you
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {error ? (
        <p className="mt-4 text-sm text-rose-400" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-10 flex flex-col gap-3">
        <Button
          disabled={busy || selectedIds.length < 1}
          onClick={onStart}
          className="min-h-12"
        >
          {busy ? "Starting…" : "Start Movie Night"}
        </Button>
        {onCancel ? (
          <Button variant="ghost" disabled={busy} onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
    </div>
  );
}
