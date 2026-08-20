"use client";

import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { MOTION } from "@/lib/motion";

type MovieNightWaitingRoomProps = {
  mode: "host" | "participant" | "invite";
  busy?: boolean;
  ending?: boolean;
  error?: string | null;
  onJoin?: () => void;
  onCancel?: () => void;
};

export function MovieNightWaitingRoom({
  mode,
  busy = false,
  ending = false,
  error = null,
  onJoin,
  onCancel,
}: MovieNightWaitingRoomProps) {
  if (mode === "invite") {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-5 text-center">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: MOTION.duration, ease: MOTION.ease }}
        >
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-netflix-red">
            Movie Night
          </p>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-white">
            You&apos;re invited to Movie Night
          </h1>
          <p className="mt-3 text-sm text-netflix-muted">
            Movie Night is waiting for you.
          </p>
          {error ? (
            <p className="mt-4 text-sm text-rose-400">{error}</p>
          ) : null}
          <Button
            className="mt-10 w-full max-w-xs"
            disabled={busy}
            onClick={onJoin}
          >
            {busy ? "Joining…" : "Join Movie Night"}
          </Button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-5 text-center">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: MOTION.duration, ease: MOTION.ease }}
      >
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-netflix-red">
          Movie Night
        </p>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-white">
          Waiting for your crew…
        </h1>
        <p className="mt-3 text-sm text-netflix-muted">
          Movie Night starts when everyone joins.
        </p>
        {error ? (
          <p className="mt-4 text-sm text-rose-400">{error}</p>
        ) : null}
        {onCancel ? (
          <Button
            variant="ghost"
            className="mt-10"
            onClick={onCancel}
            disabled={ending}
          >
            Cancel
          </Button>
        ) : null}
      </motion.div>
    </div>
  );
}
