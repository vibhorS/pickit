"use client";

import {
  animate,
  motion,
  useMotionValue,
  useTransform,
} from "framer-motion";
import { useState, type ReactNode } from "react";
import type { VoteValue } from "@/lib/types";

const SWIPE_THRESHOLD = 120;

type SwipeableVoteShellProps = {
  onVote: (vote: VoteValue) => void;
  children: ReactNode;
  footer: (vote: (value: VoteValue) => void) => ReactNode;
  /** When true, drag is off (e.g. already voted / submitting). */
  disabled?: boolean;
  likeLabel?: string;
  passLabel?: string;
  className?: string;
  bodyClassName?: string;
  footerClassName?: string;
};

export function SwipeableVoteShell({
  onVote,
  children,
  footer,
  disabled = false,
  likeLabel = "I'd Watch",
  passLabel = "Not for Me",
  className = "",
  bodyClassName = "",
  footerClassName = "",
}: SwipeableVoteShellProps) {
  const [locked, setLocked] = useState(false);
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-240, 0, 240], [-11, 0, 11]);
  const likeTint = useTransform(x, [0, SWIPE_THRESHOLD], [0, 0.2]);
  const passTint = useTransform(x, [-SWIPE_THRESHOLD, 0], [0.2, 0]);
  const likeLabelOpacity = useTransform(x, [36, SWIPE_THRESHOLD], [0, 1]);
  const passLabelOpacity = useTransform(x, [-SWIPE_THRESHOLD, -36], [1, 0]);

  const dragEnabled = !locked && !disabled;

  async function commit(vote: VoteValue) {
    if (locked || disabled) return;
    setLocked(true);

    const exitX =
      vote === "like"
        ? Math.max(window.innerWidth * 1.1, 480)
        : -Math.max(window.innerWidth * 1.1, 480);

    await animate(x, exitX, { duration: 0.22, ease: [0.25, 0.1, 0.25, 1] });
    onVote(vote);
  }

  function handleDragEnd(
    _: unknown,
    info: { offset: { x: number }; velocity: { x: number } },
  ) {
    if (locked || disabled) return;

    const shouldLike =
      info.offset.x > SWIPE_THRESHOLD || info.velocity.x > 850;
    const shouldPass =
      info.offset.x < -SWIPE_THRESHOLD || info.velocity.x < -850;

    if (shouldLike) {
      void commit("like");
      return;
    }

    if (shouldPass) {
      void commit("pass");
      return;
    }

    void animate(x, 0, { duration: 0.2, ease: [0.25, 0.1, 0.25, 1] });
  }

  return (
    <motion.div
      style={{ x, rotate }}
      drag={dragEnabled ? "x" : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.82}
      dragDirectionLock
      onDragEnd={handleDragEnd}
      className={`relative mx-auto flex w-full touch-pan-x flex-col overflow-hidden rounded-2xl bg-netflix-surface shadow-[var(--shadow-card)] will-change-transform ${className}`}
    >
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 bg-emerald-500/80"
        style={{ opacity: likeTint }}
      />
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 bg-rose-500/70"
        style={{ opacity: passTint }}
      />

      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute left-4 top-4 z-20 rounded-full border border-emerald-200/30 bg-black/35 px-3 py-1 text-[0.6875rem] font-semibold uppercase tracking-wide text-emerald-100 backdrop-blur-sm"
        style={{ opacity: likeLabelOpacity }}
      >
        {likeLabel}
      </motion.span>
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute right-4 top-4 z-20 rounded-full border border-rose-200/25 bg-black/35 px-3 py-1 text-[0.6875rem] font-semibold uppercase tracking-wide text-rose-100 backdrop-blur-sm"
        style={{ opacity: passLabelOpacity }}
      >
        {passLabel}
      </motion.span>

      <div className={`relative z-0 min-h-0 flex-1 overflow-hidden ${bodyClassName}`}>
        {children}
      </div>
      <div
        className={`relative z-20 shrink-0 border-t border-white/[0.06] bg-netflix-surface/95 backdrop-blur-sm ${footerClassName}`}
      >
        {footer(commit)}
      </div>
    </motion.div>
  );
}
