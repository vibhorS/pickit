"use client";

import type { ListScope } from "@/lib/collections/list-scope";

type ListScopePickerProps = {
  value: ListScope;
  onChange: (scope: ListScope) => void;
  crewName?: string | null;
  disabled?: boolean;
};

export function ListScopePicker({
  value,
  onChange,
  crewName,
  disabled,
}: ListScopePickerProps) {
  const sharedLabel = crewName
    ? `Shared with ${crewName}`
    : "Shared with crew";

  return (
    <fieldset className="space-y-2" disabled={disabled}>
      <legend className="text-sm text-netflix-muted">Who can access</legend>
      <label className="flex cursor-pointer items-center gap-3 rounded-xl bg-white/[0.04] px-3 py-2.5">
        <input
          type="radio"
          name="list-scope"
          checked={value === "personal"}
          onChange={() => onChange("personal")}
          className="size-4 accent-netflix-red"
        />
        <span className="text-sm text-white">Just me</span>
      </label>
      <label
        className={`flex items-center gap-3 rounded-xl bg-white/[0.04] px-3 py-2.5 ${
          crewName ? "cursor-pointer" : "cursor-not-allowed opacity-50"
        }`}
      >
        <input
          type="radio"
          name="list-scope"
          checked={value === "shared"}
          onChange={() => onChange("shared")}
          disabled={!crewName}
          className="size-4 accent-netflix-red"
        />
        <span className="text-sm text-white">{sharedLabel}</span>
      </label>
      {!crewName ? (
        <p className="text-xs text-netflix-muted">
          Join or create a crew to share lists.
        </p>
      ) : null}
    </fieldset>
  );
}
