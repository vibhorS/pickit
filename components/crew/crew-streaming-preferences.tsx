"use client";

import { useEffect, useMemo, useState } from "react";
import { ProviderLogo } from "@/components/streaming/provider-logo";
import { Button } from "@/components/ui/button";
import { uniqueCatalogForPreferences } from "@/lib/streaming/provider-catalog";
import { analytics } from "@/lib/observability/analytics";
import { crewService } from "@/lib/services/crew/crew-service";
import { useAuthStore } from "@/store/auth-store";
import {
  selectCrewStreamingProviderIds,
  useCrewPreferencesStore,
} from "@/store/crew-preferences-store";
import { useCrewStore } from "@/store/crew-store";

type CrewStreamingPreferencesPanelProps = {
  crewId: string;
};

export function CrewStreamingPreferencesPanel({
  crewId,
}: CrewStreamingPreferencesPanelProps) {
  const profile = useAuthStore((state) => state.profile);
  const crew = useCrewStore((state) => state.crew);
  const setSnapshot = useCrewStore((state) => state.setSnapshot);
  const localIds = useCrewPreferencesStore((state) =>
    selectCrewStreamingProviderIds(state, crewId),
  );
  const catalog = uniqueCatalogForPreferences();

  // Crew column is SoT once populated; fall back to legacy local cache so
  // existing selections still appear until the first Save Changes.
  const crewSavedIds = useMemo(() => {
    if (crew?.id !== crewId) return [];
    return crew.streamingServices ?? [];
  }, [crew?.id, crew?.streamingServices, crewId]);

  const initialDraftIds = useMemo(() => {
    if (crewSavedIds.length > 0) return crewSavedIds;
    return localIds;
  }, [crewSavedIds, localIds]);

  const [draftIds, setDraftIds] = useState<number[]>(initialDraftIds);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDraftIds(initialDraftIds);
    setSavedNotice(false);
    setError(null);
  }, [initialDraftIds]);

  const selected = new Set(draftIds);
  const dirty =
    [...new Set(draftIds)].sort((a, b) => a - b).join(",") !==
    [...new Set(crewSavedIds)].sort((a, b) => a - b).join(",");

  function toggle(providerId: number) {
    const option = catalog.find((entry) => entry.id === providerId);
    if (!option) return;

    const nextShort = option.shortName;
    const relatedIds = catalog
      .filter((entry) => entry.shortName === nextShort)
      .map((entry) => entry.id);

    const isOn = relatedIds.some((id) => selected.has(id));
    let next = [...draftIds];
    if (isOn) {
      next = next.filter((id) => !relatedIds.includes(id));
    } else {
      next = [...new Set([...next, providerId])];
    }
    setDraftIds(next);
    setSavedNotice(false);
  }

  async function saveChanges() {
    if (!profile || saving || !dirty) return;
    setSaving(true);
    setError(null);
    try {
      await crewService.updateStreamingServices(profile.id, draftIds);
      const snapshot = await crewService.getSnapshot(profile.id);
      if (snapshot) setSnapshot(snapshot);
      setSavedNotice(true);
      analytics.track("crew_streaming_services_saved", {
        count: draftIds.length,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save streaming services.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mt-8 border-t border-white/10 pt-8">
      <h3 className="text-sm font-semibold text-white">
        Which streaming services does your household have?
      </h3>
      <p className="mt-1 text-sm text-netflix-muted">
        Shared with your Crew. Movie Night uses these to show where to watch.
      </p>
      <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {catalog.map((provider) => {
          const isSelected = selected.has(provider.id);
          const inputId = `crew-stream-${crewId}-${provider.id}`;
          return (
            <li key={provider.id}>
              <label
                htmlFor={inputId}
                className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition ${
                  isSelected
                    ? "bg-netflix-red/15 ring-1 ring-netflix-red/50"
                    : "bg-white/[0.04] hover:bg-white/[0.07]"
                }`}
              >
                <input
                  id={inputId}
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => toggle(provider.id)}
                  className="size-4 shrink-0 rounded border-white/30 bg-transparent text-netflix-red focus:ring-netflix-red/40"
                />
                <ProviderLogo
                  providerId={provider.id}
                  name={provider.shortName}
                  logoPath={provider.logoPath}
                />
                <span className="text-sm text-white">{provider.shortName}</span>
              </label>
            </li>
          );
        })}
      </ul>
      {draftIds.length === 0 ? (
        <p className="mt-3 text-xs text-netflix-muted/70">
          Nothing selected yet — choose services, then save.
        </p>
      ) : null}
      {error ? (
        <p className="mt-3 text-sm text-rose-400" role="alert">
          {error}
        </p>
      ) : null}
      {savedNotice && !dirty ? (
        <p className="mt-3 text-sm text-emerald-300/90" role="status">
          Saved for your Crew.
        </p>
      ) : null}
      <div className="mt-5">
        <Button
          type="button"
          disabled={!dirty || saving}
          onClick={() => void saveChanges()}
        >
          {saving ? "Saving…" : "Save Changes"}
        </Button>
      </div>
    </section>
  );
}
