"use client";

import { Button } from "@/components/ui/button";

type MovieNightResumePromptProps = {
  busy?: boolean;
  onResume: () => void;
  onStartFresh: () => void;
  onCancel?: () => void;
};

export function MovieNightResumePrompt({
  busy = false,
  onResume,
  onStartFresh,
  onCancel,
}: MovieNightResumePromptProps) {
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center px-5 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-netflix-red">
        Movie Night
      </p>
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-white">
        You have a Movie Night in progress
      </h1>
      <p className="mt-3 text-sm text-netflix-muted">
        Continue where you left off?
      </p>
      <div className="mt-10 flex w-full max-w-xs flex-col gap-3">
        <Button disabled={busy} onClick={onResume}>
          {busy ? "Opening…" : "Resume"}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={onStartFresh}>
          Start Fresh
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
