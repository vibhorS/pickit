"use client";

import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { MOTION } from "@/lib/motion";

export type WaitingParticipantRow = {
  userId: string;
  displayName: string;
  joined: boolean;
};

type MovieNightWaitingRoomProps = {
  mode: "host" | "participant" | "invite";
  busy?: boolean;
  ending?: boolean;
  error?: string | null;
  participants?: WaitingParticipantRow[];
  onJoin?: () => void;
  onCancel?: () => void;
};

export function MovieNightWaitingRoom({
  mode,
  busy = false,
  ending = false,
  error = null,
  participants = [],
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
            Your crew is waiting for you.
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
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col justify-center px-5">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: MOTION.duration, ease: MOTION.ease }}
      >
        <p className="text-center text-xs font-semibold uppercase tracking-[0.2em] text-netflix-red">
          Movie Night
        </p>
        <h1 className="mt-4 text-center text-3xl font-bold tracking-tight text-white">
          Waiting for your crew
        </h1>
        <p className="mt-3 text-center text-sm text-netflix-muted">
          Movie Night starts when everyone joins.
        </p>

        {participants.length > 0 ? (
          <ul className="mt-8 space-y-2">
            {participants.map((row) => (
              <li
                key={row.userId}
                className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.04] px-4 py-3"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span
                    className={`size-2.5 shrink-0 rounded-full ${
                      row.joined
                        ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.45)]"
                        : "bg-white/20"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate text-sm font-medium text-white">
                    {row.displayName}
                  </span>
                </span>
                <span
                  className={`shrink-0 text-xs ${
                    row.joined ? "text-emerald-300/90" : "text-netflix-muted"
                  }`}
                >
                  {row.joined ? "Joined" : "Not here yet"}
                </span>
              </li>
            ))}
          </ul>
        ) : null}

        {error ? (
          <p className="mt-4 text-center text-sm text-rose-400">{error}</p>
        ) : null}
        {onCancel ? (
          <div className="mt-10 flex justify-center">
            <Button variant="ghost" onClick={onCancel} disabled={ending}>
              {ending ? "Canceling…" : "Cancel"}
            </Button>
          </div>
        ) : null}
      </motion.div>
    </div>
  );
}
