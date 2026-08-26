"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/hooks/use-cloud-data";
import { getCloudRepositories } from "@/lib/repositories/cloud";
import {
  loadCloudSnapshot,
  migrateLocalDataToSupabase,
} from "@/lib/services/cloud/migration";
import { crewService } from "@/lib/services/crew/crew-service";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { isLegacyUserId } from "@/lib/identity/canonical-user-id";
import { cloudSyncEngine } from "@/lib/sync/cloud-sync-engine";
import { logger } from "@/lib/observability/logger";
import { useAuthStore } from "@/store/auth-store";
import { useCrewStore } from "@/store/crew-store";
import { useLocalCollectionStore } from "@/store/local-collection-store";
import { useSyncStore } from "@/store/sync-store";
import { useVoteStore } from "@/store/vote-store";
import { useCollaborationStore } from "@/store/collaboration-store";
import { useSettingsStore } from "@/store/settings-store";
import type { Collection } from "@/lib/types";
import type { CollectionMovie } from "@/lib/services/movie-service";

/**
 * Boots cloud sync, migrates local data once, hydrates Crew-scoped stores,
 * and subscribes to realtime invalidation.
 */
export function CloudDataProvider({ children }: { children: React.ReactNode }) {
  const profile = useAuthStore((state) => state.profile);
  const setSyncMeta = useAuthStore((state) => state.setCloudSyncMeta);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    useSyncStore.getState().setRepositoryMode("cloud");
    cloudSyncEngine.start();
    const unsub = cloudSyncEngine.subscribe((status, pendingOps) => {
      setSyncMeta?.(status, pendingOps);
    });
    return () => {
      unsub();
      cloudSyncEngine.stop();
    };
  }, [setSyncMeta]);

  useEffect(() => {
    if (!profile || !isSupabaseConfigured()) return;
    let cancelled = false;
    const unsubs: Array<() => void> = [];
    const userId = profile.id;

    async function boot() {
      try {
        try {
          await migrateLocalDataToSupabase(userId);
        } catch (error) {
          // One-time migration must not block cloud hydrate (e.g. RLS on data_migrations).
          logger.error("Cloud migration failed", {
            message: error instanceof Error ? error.message : "unknown",
          });
        }
        if (cancelled) return;

        await crewService.ensureCrew(profile!);
        if (cancelled) return;

        const [snapshot, crewSnapshot] = await Promise.all([
          loadCloudSnapshot(userId),
          crewService.getSnapshot(userId),
        ]);
        if (cancelled) return;

        mergeCloudSnapshot(userId, snapshot);

        useCrewStore.getState().setSnapshot(crewSnapshot);

        if (crewSnapshot) {
          void crewService.setPresence(
            userId,
            "online",
            crewSnapshot.crew.id,
          );
          const memberIds = crewSnapshot.members.map((m) => m.userId);
          const presence = await getCloudRepositories().crew.listPresence(
            memberIds,
          );
          if (!cancelled) useCrewStore.getState().setPresence(presence);
        }

        const prefs = await getCloudRepositories().preferences.get(userId);
        if (prefs) {
          useSettingsStore.setState({
            appearance: prefs.appearance,
            analyticsOptIn: prefs.analyticsOptIn,
            developerMode: prefs.developerMode,
          });
        }

        void queryClient.invalidateQueries({
          queryKey: queryKeys.lists(userId),
        });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.ratings(userId),
        });

        const repos = getCloudRepositories();
        const crewId = snapshot.crewId;
        useSyncStore.getState().setRealtimeConnected(true);

        if (crewId) {
          unsubs.push(
            repos.crew.subscribe(crewId, () => {
              useSyncStore.getState().recordRealtimeEvent("crew", crewId);
              void refreshFromCloud(userId, queryClient);
            }),
          );
          unsubs.push(
            repos.lists.subscribeCrew(crewId, () => {
              useSyncStore.getState().recordRealtimeEvent("lists", crewId);
              void refreshFromCloud(userId, queryClient);
              void queryClient.invalidateQueries({
                queryKey: queryKeys.lists(userId),
              });
            }),
          );
        } else {
          unsubs.push(
            repos.lists.subscribe(userId, () => {
              useSyncStore.getState().recordRealtimeEvent("lists", userId);
              void refreshFromCloud(userId, queryClient);
              void queryClient.invalidateQueries({
                queryKey: queryKeys.lists(userId),
              });
            }),
          );
        }

        unsubs.push(
          repos.ratings.subscribe(userId, () => {
            useSyncStore.getState().recordRealtimeEvent("ratings", userId);
            void refreshFromCloud(userId, queryClient);
            void queryClient.invalidateQueries({
              queryKey: queryKeys.ratings(userId),
            });
          }),
        );
        unsubs.push(
          repos.recommendations.subscribe(userId, () => {
            useSyncStore.getState().recordRealtimeEvent(
              "recommendations",
              userId,
            );
            void refreshFromCloud(userId, queryClient);
            void queryClient.invalidateQueries({
              queryKey: queryKeys.recommendations(userId),
            });
          }),
        );

        useSyncStore.getState().recordEvent({
          type: "snapshot_applied",
          entity: "boot",
          entityId: userId,
          detail: `${snapshot.lists.length} lists, ${Object.values(snapshot.byCollection).flat().length} recs`,
        });

        logger.info("Cloud data hydrated", {
          userId,
          crewId: crewId ?? undefined,
        });
      } catch (error) {
        logger.error("Cloud boot failed", {
          message: error instanceof Error ? error.message : "unknown",
        });
      }
    }

    void boot();
    return () => {
      cancelled = true;
      useSyncStore.getState().setRealtimeConnected(false);
      for (const unsub of unsubs) unsub();
      void crewService.setPresence(userId, "offline");
    };
  }, [profile, queryClient]);

  // App-wide crew presence heartbeat (updated_at as last_seen).
  // Independent of Movie Night session — any authenticated screen keeps you active.
  useEffect(() => {
    if (!profile || !isSupabaseConfigured()) return;
    let cancelled = false;
    const userId = profile.id;

    async function pulse() {
      const crew = useCrewStore.getState().crew;
      const members = useCrewStore.getState().members;
      if (!crew) return;
      const visible =
        typeof document === "undefined" ||
        document.visibilityState === "visible";
      await crewService.setPresence(
        userId,
        visible ? "online" : "recently-active",
        crew.id,
      );
      if (cancelled) return;
      const presence = await getCloudRepositories().crew.listPresence(
        members.map((member) => member.userId),
      );
      if (!cancelled) useCrewStore.getState().setPresence(presence);
    }

    void pulse();
    const interval = window.setInterval(() => void pulse(), 20_000);
    const onVisibility = () => {
      void pulse();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [profile]);

  return <>{children}</>;
}

type CloudSnapshot = Awaited<ReturnType<typeof loadCloudSnapshot>>;

/**
 * Merge cloud snapshot into local state instead of replacing it.
 * Cloud wins for collections and items; local-only items (pending sync) are preserved.
 */
function mergeCloudSnapshot(userId: string, snapshot: CloudSnapshot) {
  const localState = useLocalCollectionStore.getState();
  const localCollections = localState.createdCollections;
  const localByCollection = localState.byCollection;
  const localByProduct = localState.byProductCollection;
  const localCaptures = localState.captures;

  useVoteStore.getState().mergeVotes(snapshot.votes);

  const cloudCollectionIds = new Set(snapshot.lists.map((c) => c.id));
  const mergedCollections: Collection[] = [...snapshot.lists];
  for (const localCollection of localCollections) {
    if (!cloudCollectionIds.has(localCollection.id)) {
      mergedCollections.push(localCollection);
    }
  }

  const mergedByCollection: Record<string, CollectionMovie[]> = {};
  const allCollectionIds = new Set([
    ...Object.keys(localByCollection),
    ...Object.keys(snapshot.byCollection),
  ]);

  for (const collectionId of allCollectionIds) {
    const cloudItems = snapshot.byCollection[collectionId] ?? [];
    const localItems = localByCollection[collectionId] ?? [];

    const byMovieId = new Map<string, CollectionMovie>();
    for (const item of localItems) {
      byMovieId.set(item.movie.id, item);
    }
    for (const item of cloudItems) {
      const existing = byMovieId.get(item.movie.id);
      if (existing) {
        const localTime = existing.addedAt
          ? new Date(existing.addedAt).getTime()
          : 0;
        const cloudTime = item.addedAt
          ? new Date(item.addedAt).getTime()
          : 0;
        if (cloudTime >= localTime) {
          byMovieId.set(item.movie.id, item);
        } else {
          useSyncStore.getState().recordMergeConflict(
            "recommendation",
            `${collectionId}:${item.movie.id}`,
            "local newer than cloud — kept local",
          );
        }
      } else {
        byMovieId.set(item.movie.id, item);
      }
    }
    const merged = Array.from(byMovieId.values());
    if (merged.length > 0) {
      mergedByCollection[collectionId] = merged;
    }
  }

  const mergedByProduct: Record<string, import("@/lib/items/types").PickableItem[]> =
    {};
  const productCollectionIds = new Set([
    ...Object.keys(localByProduct ?? {}),
    ...Object.keys(snapshot.byProductCollection ?? {}),
  ]);
  for (const collectionId of productCollectionIds) {
    const cloudItems = snapshot.byProductCollection?.[collectionId] ?? [];
    const localItems = localByProduct?.[collectionId] ?? [];
    const byId = new Map<string, (typeof cloudItems)[number]>();
    for (const item of localItems) byId.set(item.id, item);
    for (const item of cloudItems) byId.set(item.id, item);
    const merged = Array.from(byId.values());
    if (merged.length > 0) mergedByProduct[collectionId] = merged;
  }

  useLocalCollectionStore.setState({
    createdCollections: mergedCollections,
    byCollection: mergedByCollection,
    byProductCollection: mergedByProduct,
    captures: localCaptures,
  });

  const asUsers = snapshot.memberProfiles.map((profile) => ({
    id: profile.id,
    name: profile.name,
    email: profile.email,
    avatarUrl: profile.avatarUrl,
    color: profile.color,
  }));

  useCollaborationStore.setState((state) => {
    const byId = new Map(state.users.map((user) => [user.id, user]));
    for (const user of asUsers) {
      byId.set(user.id, { ...byId.get(user.id), ...user });
    }
    if (!byId.has(userId) && asUsers.length === 0) {
      const active = useAuthStore.getState().profile;
      if (active) {
        byId.set(active.id, {
          id: active.id,
          name: active.displayName,
          email: active.email ?? undefined,
          avatarUrl: active.avatarUrl ?? undefined,
          color: active.color,
        });
      }
    }
    return {
      users: Array.from(byId.values()).filter(
        (user) => !isLegacyUserId(user.id),
      ),
      activeUserId: userId,
      memberships: snapshot.memberships.length
        ? snapshot.memberships
        : state.memberships.filter(
            (membership) => !isLegacyUserId(membership.userId),
          ),
    };
  });

  const profile = useAuthStore.getState().profile;
  if (profile) {
    useCollaborationStore.getState().adoptCanonicalIdentity({
      userId: profile.id,
      displayName: profile.displayName,
      email: profile.email,
      avatarUrl: profile.avatarUrl,
      color: profile.color,
      partnerUserId: useAuthStore.getState().partner.partner?.id ?? null,
    });
  }
}

async function refreshFromCloud(
  userId: string,
  queryClient?: ReturnType<typeof useQueryClient>,
) {
  const [snapshot, crewSnapshot] = await Promise.all([
    loadCloudSnapshot(userId),
    crewService.getSnapshot(userId),
  ]);
  mergeCloudSnapshot(userId, snapshot);
  useCrewStore.getState().setSnapshot(crewSnapshot);
  if (crewSnapshot) {
    const presence = await getCloudRepositories().crew.listPresence(
      crewSnapshot.members.map((m) => m.userId),
    );
    useCrewStore.getState().setPresence(presence);
  }
  void queryClient;
}
