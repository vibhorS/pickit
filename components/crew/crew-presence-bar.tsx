"use client";

import { useEffect, useState } from "react";
import { isCrewMemberAppActive } from "@/lib/crew/presence-active";
import { useCrewStore } from "@/store/crew-store";

type CrewPresenceBarProps = {
  className?: string;
  /** Sticky within the Movie Night chrome (does not scroll away). */
  sticky?: boolean;
};

/**
 * Subtle Movie Night header: silent app-presence dots + crew name.
 * Presence = anywhere in PickIt (not Movie Night join/vote state).
 */
export function CrewPresenceBar({
  className = "",
  sticky = false,
}: CrewPresenceBarProps) {
  const crew = useCrewStore((state) => state.crew);
  const members = useCrewStore((state) => state.members);
  const presenceList = useCrewStore((state) => state.presence);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 5_000);
    return () => window.clearInterval(timer);
  }, []);

  if (!crew || members.length === 0) return null;

  const ordered = [...members].sort(
    (a, b) => Date.parse(a.joinedAt) - Date.parse(b.joinedAt),
  );

  return (
    <div
      className={`${
        sticky
          ? "sticky top-0 z-30 -mx-3 shrink-0 border-b border-white/[0.06] bg-netflix-black/95 px-3 pb-2.5 pt-1 backdrop-blur-md sm:-mx-5 sm:px-5"
          : "mb-6"
      } ${className}`}
    >
      <div
        className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.06] bg-white/[0.03] px-3.5 py-2.5 sm:px-4"
        aria-label={`${crew.name} crew`}
      >
        <ul className="flex items-center gap-2" aria-hidden="true">
          {ordered.map((member) => {
            const presence = presenceList.find(
              (entry) => entry.userId === member.userId,
            );
            const active = isCrewMemberAppActive(presence, now);
            return (
              <li key={member.userId}>
                <span
                  className={`block size-2.5 rounded-full transition-colors duration-300 ${
                    active
                      ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.45)]"
                      : "bg-white/20"
                  }`}
                />
              </li>
            );
          })}
        </ul>
        <p className="min-w-0 truncate text-right text-sm font-medium tracking-tight text-white/80">
          {crew.name}
        </p>
      </div>
    </div>
  );
}
