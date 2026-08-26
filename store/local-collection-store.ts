import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  defaultEmojiForKind,
  type ItemKind,
  type PickableItem,
  type PlaceAttrs,
} from "@/lib/items/types";
import { withSavedTimestamp } from "@/lib/recommendation-metadata";
import { TMDB_SEARCH_SOURCE } from "@/lib/recommendation-source";
import type { CollectionMovie } from "@/lib/services/movie-service";
import type {
  Collection,
  Movie,
  RecommendationMetadata,
  RecommendationSource,
} from "@/lib/types";
import {
  resolveListCrewId,
  type ListScope,
} from "@/lib/collections/list-scope";
import { useCollaborationStore } from "@/store/collaboration-store";
import { useCrewStore } from "@/store/crew-store";

/** Stable empty snapshot — never return a fresh [] from a Zustand selector. */
export const EMPTY_LOCAL_ITEMS: CollectionMovie[] = [];
export const EMPTY_PLACE_ITEMS: PickableItem[] = [];
export const EMPTY_CAPTURES: CaptureEvent[] = [];
export const EMPTY_CREATED_COLLECTIONS: Collection[] = [];
export const EMPTY_REMOVED_MOVIE_IDS: string[] = [];
export const EMPTY_COLLECTION_OVERRIDES: Record<
  string,
  CollectionOverride
> = {};

export type CollectionOverride = {
  name?: string;
  emoji?: string;
  deleted?: boolean;
  removedMovieIds?: string[];
};

export type CaptureEvent = {
  id: string;
  movie: Movie;
  collectionIds: string[];
  source: RecommendationSource;
  metadata?: RecommendationMetadata;
  capturedAt: string;
  capturedByUserId: string;
};

export type CreateCollectionInput = {
  name: string;
  emoji?: string;
  itemKind?: ItemKind;
  /** Personal (default) or shared with the active crew. */
  scope?: ListScope;
};

type LocalCollectionStore = {
  /** Movies added via TMDb search — keyed by collectionId. */
  byCollection: Record<string, CollectionMovie[]>;
  /** Non-movie places on restaurant lists — keyed by collectionId. */
  byPlaceCollection: Record<string, PickableItem[]>;
  /** User-created collections (merged with seed collections in UI). */
  createdCollections: Collection[];
  collectionOverrides: Record<string, CollectionOverride>;
  /** Capture inbox history (newest first). */
  captures: CaptureEvent[];
  /** Active persistence scope (authenticated user id, or null when signed out). */
  scopedUserId: string | null;
  addMovie: (
    collectionId: string,
    movie: Movie,
    source?: RecommendationSource,
    metadata?: RecommendationMetadata,
  ) => boolean;
  addMovieToCollections: (
    collectionIds: string[],
    movie: Movie,
    source?: RecommendationSource,
    metadata?: RecommendationMetadata,
  ) => { added: string[]; already: string[] };
  addPlaceToCollection: (
    collectionId: string,
    place: {
      title: string;
      sourceUrl?: string;
      imageUrl?: string;
      locality?: string;
      address?: string;
      cuisine?: string;
      priceLevel?: string;
      rating?: string | number;
    },
  ) => Promise<{ ok: boolean; itemId?: string; error?: string }>;
  createCollection: (
    nameOrInput: string | CreateCollectionInput,
    emoji?: string,
  ) => Collection;
  renameCollection: (
    collectionId: string,
    name: string,
    emoji?: string,
  ) => void;
  deleteCollection: (collectionId: string) => void;
  setCollectionScope: (collectionId: string, scope: ListScope) => void;
  removeMovie: (collectionId: string, movieId: string) => void;
  removePlace: (collectionId: string, placeId: string) => void;
  updatePlace: (
    collectionId: string,
    placeId: string,
    patch: {
      title: string;
      sourceUrl?: string;
      imageUrl?: string;
      locality?: string;
      address?: string;
      cuisine?: string;
      priceLevel?: string;
      rating?: string | number;
    },
  ) => Promise<{ ok: boolean; error?: string }>;
  getItems: (collectionId: string) => CollectionMovie[];
  getPlaces: (collectionId: string) => PickableItem[];
  getItem: (
    collectionId: string,
    movieId: string,
  ) => CollectionMovie | undefined;
};

/** Persist namespace prefix — never share one global bucket across accounts. */
export const LOCAL_COLLECTIONS_PERSIST_PREFIX =
  "decision-local-collections";

export function getLocalCollectionsPersistName(
  userId: string | null | undefined,
): string {
  if (userId && userId.trim()) {
    return `${LOCAL_COLLECTIONS_PERSIST_PREFIX}:${userId.trim()}`;
  }
  return `${LOCAL_COLLECTIONS_PERSIST_PREFIX}:signed-out`;
}

const EMPTY_MEMORY_STATE = {
  byCollection: {} as Record<string, CollectionMovie[]>,
  byPlaceCollection: {} as Record<string, PickableItem[]>,
  createdCollections: EMPTY_CREATED_COLLECTIONS,
  collectionOverrides: EMPTY_COLLECTION_OVERRIDES,
  captures: EMPTY_CAPTURES,
};

function newId(prefix: string): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? `${prefix}-${crypto.randomUUID()}`
    : `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function canEditCollection(collectionId: string): boolean {
  const collaboration = useCollaborationStore.getState();
  return collaboration.memberships.some(
    (membership) =>
      membership.collectionId === collectionId &&
      membership.userId === collaboration.activeUserId,
  );
}

function canDeleteCollection(collectionId: string): boolean {
  const collaboration = useCollaborationStore.getState();
  return collaboration.memberships.some(
    (membership) =>
      membership.collectionId === collectionId &&
      membership.userId === collaboration.activeUserId &&
      membership.role === "owner",
  );
}

export const useLocalCollectionStore = create<LocalCollectionStore>()(
  persist(
    (set, get) => ({
      byCollection: {},
      byPlaceCollection: {},
      createdCollections: EMPTY_CREATED_COLLECTIONS,
      collectionOverrides: EMPTY_COLLECTION_OVERRIDES,
      captures: EMPTY_CAPTURES,
      scopedUserId: null,

      addMovie: (
        collectionId,
        movie,
        source = TMDB_SEARCH_SOURCE,
        metadata,
      ) => {
        const result = get().addMovieToCollections(
          [collectionId],
          movie,
          source,
          metadata,
        );
        return result.added.length > 0;
      },

      addMovieToCollections: (
        collectionIds,
        movie,
        source = TMDB_SEARCH_SOURCE,
        metadata,
      ) => {
        const collaboration = useCollaborationStore.getState();

        const afterBoolean = collectionIds.filter(Boolean);
        const afterUnique = Array.from(new Set(afterBoolean));

        const uniqueIds = afterUnique.filter((collectionId) => {
          const membershipsForCollection = collaboration.memberships.filter(
            (membership) => membership.collectionId === collectionId,
          );

          if (membershipsForCollection.length === 0) {
            collaboration.ensureOwner(collectionId);
            return true;
          }

          return membershipsForCollection.some(
            (membership) =>
              membership.userId === collaboration.activeUserId,
          );
        });

        const added: string[] = [];
        const already: string[] = [];

        if (!movie?.id || uniqueIds.length === 0) {
          return { added, already };
        }
        const recommendationMetadata = withSavedTimestamp(
          metadata,
          source,
        );
        const addedByUserId = collaboration.activeUserId;
        const addedAt = new Date().toISOString();

        set((state) => {
          const byCollection = { ...state.byCollection };
          const collectionOverrides = {
            ...state.collectionOverrides,
          };

          for (const collectionId of uniqueIds) {
            if (collectionOverrides[collectionId]?.deleted) {
              already.push(collectionId);
              continue;
            }
            const existing = byCollection[collectionId] ?? EMPTY_LOCAL_ITEMS;
            if (existing.some((item) => item.movie.id === movie.id)) {
              already.push(collectionId);
              continue;
            }

            byCollection[collectionId] = [
              ...existing,
              {
                movie,
                source,
                metadata: recommendationMetadata,
                addedByUserId,
                addedAt,
              },
            ];
            const currentOverride = collectionOverrides[collectionId];
            if (currentOverride?.removedMovieIds?.includes(movie.id)) {
              collectionOverrides[collectionId] = {
                ...currentOverride,
                removedMovieIds: currentOverride.removedMovieIds.filter(
                  (movieId) => movieId !== movie.id,
                ),
              };
            }
            added.push(collectionId);
          }

          if (added.length === 0) {
            return { byCollection };
          }

          const event: CaptureEvent = {
            id: newId("capture"),
            movie,
            collectionIds: added,
            source,
            metadata: recommendationMetadata,
            capturedAt: addedAt,
            capturedByUserId: addedByUserId,
          };

          return {
            byCollection,
            collectionOverrides,
            captures: [event, ...state.captures].slice(0, 40),
          };
        });

        if (added.length === 0) {
          return { added, already };
        }

        for (const collectionId of added) {
          collaboration.recordActivity({
            collectionId,
            movieId: movie.id,
            userId: collaboration.activeUserId,
            type: "movie-added",
          });
          void import("@/lib/events/bus").then(({ createEventId, domainEventBus }) => {
            domainEventBus.publish({
              id: createEventId(),
              type: "recommendation.added",
              occurredAt: addedAt,
              actorUserId: addedByUserId,
              collectionId,
              payload: {
                movieId: movie.id,
                note: recommendationMetadata?.notes,
                sourceLabel: source.label,
              },
            });
          });
          void import("@/lib/observability/analytics").then(({ analytics }) => {
            analytics.track("recommendation_added", {
              collectionId,
              movieId: movie.id,
              source: source.type,
            });
          });

          void import("@/lib/supabase/client")
            .then(({ isSupabaseConfigured }) => {
              if (!isSupabaseConfigured()) return;
              void (async () => {
                const rec = {
                  id: crypto.randomUUID(),
                  listId: collectionId,
                  movieId: movie.id,
                  sourceType: source.type,
                  sourceLabel: source.label,
                  metadata: (recommendationMetadata ??
                    {}) as Record<string, unknown>,
                  note: recommendationMetadata?.notes ?? null,
                  addedByUserId,
                  createdBy: addedByUserId,
                  updatedBy: addedByUserId,
                  createdAt: addedAt,
                  updatedAt: addedAt,
                  deletedAt: null as string | null,
                };

                const {
                  createSaveTrace,
                  recordStage,
                  persistTraceToSyncStore,
                } = await import("@/lib/sync/save-pipeline-trace");
                const { getCloudRepositories } = await import(
                  "@/lib/repositories/cloud"
                );
                const { useAuthStore } = await import("@/store/auth-store");
                const { useCrewStore } = await import("@/store/crew-store");

                const repos = getCloudRepositories();
                const trace = createSaveTrace("cloud");
                trace.payload = {
                  recommendationId: rec.id,
                  listId: rec.listId,
                  movieId: rec.movieId,
                };

                try {
                  const localList = get().createdCollections.find(
                    (c) => c.id === collectionId,
                  );
                  const crewId = useCrewStore.getState().crew?.id ?? null;
                  const listPayload = {
                    id: collectionId,
                    ownerId: localList?.ownerId ?? addedByUserId,
                    crewId: localList?.householdId ?? crewId,
                    name: localList?.name ?? collectionId,
                    emoji: localList?.emoji ?? "🎬",
                    description: localList?.description ?? null,
                    archivedAt: null as string | null,
                    createdBy: localList?.createdBy ?? addedByUserId,
                    updatedBy: addedByUserId,
                    createdAt: localList?.createdAt ?? addedAt,
                    updatedAt: addedAt,
                    deletedAt: null as string | null,
                  };

                  const existingList = await repos.lists.getById(collectionId);
                  if (!existingList) {
                    await repos.lists.upsert(listPayload);
                  }
                  await repos.movies.upsert(movie);

                  if (!navigator.onLine) {
                    throw new Error(
                      "You appear to be offline — recommendation will sync once you're back online.",
                    );
                  }

                  const saved = await repos.recommendations.upsert(rec);
                  trace.supabaseResponse = {
                    id: saved.id,
                    listId: saved.listId,
                    movieId: saved.movieId,
                  };

                  try {
                    const crew = useCrewStore.getState().crew;
                    if (crew) {
                      const { crewService } = await import(
                        "@/lib/services/crew/crew-service"
                      );
                      await crewService.recordActivity({
                        crewId: crew.id,
                        userId: addedByUserId,
                        type: "movie-added",
                        listId: collectionId,
                        movieId: movie.id,
                        summary: `Added ${movie.title}`,
                      });
                    }
                  } catch {
                    // non-fatal — do not exit; upsert already succeeded
                  }
                } catch (err) {
                  const message =
                    err instanceof Error ? err.message : "Cloud save failed";
                  recordStage(trace, "pipeline", "FAILED", message);
                  useAuthStore.getState().setCloudSyncMeta("error", 1);
                  useAuthStore.setState({
                    error: `Could not save recommendation: ${message}`,
                  });
                } finally {
                  await persistTraceToSyncStore(trace);
                }
              })();
            })
            .catch((err: unknown) => {
              console.error(
                "[save-pipeline] FAILED · supabase client unavailable",
                err,
              );
            });
        }

        return { added, already };
      },

      createCollection: (nameOrInput, emojiArg) => {
        const input: CreateCollectionInput =
          typeof nameOrInput === "string"
            ? { name: nameOrInput, emoji: emojiArg }
            : nameOrInput;
        const itemKind: ItemKind = input.itemKind ?? "movie";
        const scope: ListScope = input.scope ?? "personal";
        const trimmed = input.name.trim();
        const collaboration = useCollaborationStore.getState();
        const now = new Date().toISOString();
        const ownerId = collaboration.activeUserId;
        const activeCrewId = useCrewStore.getState().crew?.id ?? null;
        const crewId = resolveListCrewId(scope, activeCrewId);
        const emoji =
          (input.emoji?.trim() || defaultEmojiForKind(itemKind)).trim() ||
          defaultEmojiForKind(itemKind);
        const collection: Collection = {
          id: newId("collection"),
          name: trimmed || (itemKind === "place" ? "Restaurants" : "Untitled"),
          emoji,
          description:
            itemKind === "place"
              ? "Places I want to try"
              : "Created from Capture",
          itemKind,
          items: [],
          ownerId,
          householdId: crewId,
          createdBy: ownerId,
          updatedBy: ownerId,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        };

        set((state) => ({
          createdCollections: [collection, ...state.createdCollections],
        }));
        collaboration.ensureOwner(collection.id);
        const crewMembers = useCrewStore.getState().members;
        if (scope === "shared" && crewId && crewMembers.length) {
          useCollaborationStore.setState((state) => ({
            memberships: [
              ...state.memberships.filter(
                (m) => m.collectionId !== collection.id,
              ),
              ...crewMembers.map((member) => ({
                id: `membership-${collection.id}-${member.userId}`,
                collectionId: collection.id,
                userId: member.userId,
                role:
                  member.role === "owner" && member.userId === ownerId
                    ? ("owner" as const)
                    : ("member" as const),
                joinedAt: member.joinedAt,
              })),
            ],
          }));
        }
        void import("@/lib/events/bus").then(({ createEventId, domainEventBus }) => {
          domainEventBus.publish({
            id: createEventId(),
            type: "list.created",
            occurredAt: now,
            actorUserId: ownerId,
            collectionId: collection.id,
            payload: { name: collection.name, itemKind },
          });
        });
        void import("@/lib/observability/analytics").then(({ analytics }) => {
          analytics.track("collection_created", {
            collectionId: collection.id,
            crewId,
            itemKind,
            source: "local_collection_store",
          });
        });
        void import("@/lib/supabase/client").then(({ isSupabaseConfigured }) => {
          if (!isSupabaseConfigured()) return;
          const list = {
            id: collection.id,
            ownerId,
            crewId,
            name: collection.name,
            emoji: collection.emoji,
            description: collection.description ?? null,
            itemKind,
            archivedAt: null as string | null,
            createdBy: ownerId,
            updatedBy: ownerId,
            createdAt: now,
            updatedAt: now,
            deletedAt: null as string | null,
          };
          void import("@/lib/sync/cloud-sync-engine").then(
            async ({ cloudSyncEngine }) => {
              await cloudSyncEngine.enqueue({
                entityType: "collection",
                entityId: list.id,
                operation: "upsert",
                payload: list,
              });
              if (navigator.onLine) {
                try {
                  const { getCloudRepositories } = await import(
                    "@/lib/repositories/cloud"
                  );
                  await getCloudRepositories().lists.upsert(list);
                  if (crewId) {
                    try {
                      const { crewService } = await import(
                        "@/lib/services/crew/crew-service"
                      );
                      await crewService.recordActivity({
                        crewId,
                        userId: ownerId,
                        type: "list-created",
                        listId: collection.id,
                        summary: `New list created: ${collection.name}`,
                      });
                    } catch {
                      // non-fatal
                    }
                  }
                } catch (err) {
                  const message =
                    err instanceof Error ? err.message : "List upsert failed";
                  console.error("[save-pipeline] FAILED · create_collection", message);
                }
              }
            },
          );
        });

        return collection;
      },

      addPlaceToCollection: async (collectionId, place) => {
        const collaboration = useCollaborationStore.getState();
        const ownerId = collaboration.activeUserId;
        if (!collectionId || !place.title.trim()) {
          return { ok: false, error: "Restaurant name is required." };
        }
        const collection = get().createdCollections.find(
          (entry) => entry.id === collectionId,
        );
        if (collection && collection.itemKind && collection.itemKind !== "place") {
          return { ok: false, error: "This list is not a restaurant list." };
        }
        if (!canEditCollection(collectionId)) {
          collaboration.ensureOwner(collectionId);
        }
        const now = new Date().toISOString();
        const entityId = newId("place");
        const attrs: PlaceAttrs = {
          locality: place.locality?.trim() || undefined,
          address: place.address?.trim() || undefined,
          cuisine: place.cuisine?.trim() || undefined,
          priceLevel: place.priceLevel?.trim() || undefined,
          rating: place.rating,
        };
        const item: PickableItem = {
          id: entityId,
          kind: "place",
          title: place.title.trim(),
          imageUrl: place.imageUrl?.trim() || "",
          primaryUrl: place.sourceUrl?.trim() || undefined,
          attrs,
          addedByUserId: ownerId,
          addedAt: now,
          metadata: { captureMethod: place.sourceUrl ? "url" : "manual" },
        };

        set((state) => {
          const existing = state.byPlaceCollection[collectionId] ?? [];
          if (
            existing.some(
              (entry) =>
                (item.primaryUrl &&
                  entry.primaryUrl === item.primaryUrl) ||
                entry.id === item.id,
            )
          ) {
            return state;
          }
          return {
            byPlaceCollection: {
              ...state.byPlaceCollection,
              [collectionId]: [item, ...existing],
            },
          };
        });

        try {
          const { isSupabaseConfigured } = await import("@/lib/supabase/client");
          if (!isSupabaseConfigured()) {
            return { ok: true, itemId: entityId };
          }
          const { getCloudRepositories } = await import(
            "@/lib/repositories/cloud"
          );
          const repos = getCloudRepositories();
          await repos.entities.upsert({
            id: entityId,
            kind: "place",
            title: item.title,
            imageUrl: item.imageUrl,
            primaryUrl: item.primaryUrl ?? null,
            attrs: attrs as Record<string, unknown>,
            createdBy: ownerId,
            updatedBy: ownerId,
            createdAt: now,
            updatedAt: now,
            deletedAt: null,
          });
          await repos.listEntities.upsert({
            listId: collectionId,
            entityId,
            metadata: item.metadata ?? {},
            note: null,
            addedByUserId: ownerId,
            createdBy: ownerId,
            updatedBy: ownerId,
            createdAt: now,
            updatedAt: now,
            deletedAt: null,
          });
          return { ok: true, itemId: entityId };
        } catch (err) {
          return {
            ok: false,
            error:
              err instanceof Error
                ? err.message
                : "Could not save restaurant. Apply the entities migration if needed.",
          };
        }
      },

      getPlaces: (collectionId) => {
        if (!collectionId) return EMPTY_PLACE_ITEMS;
        return get().byPlaceCollection[collectionId] ?? EMPTY_PLACE_ITEMS;
      },

      renameCollection: (collectionId, name, emoji) => {
        const trimmedName = name.trim();
        if (
          !collectionId ||
          !trimmedName ||
          !canEditCollection(collectionId)
        ) {
          return;
        }
        set((state) => ({
          collectionOverrides: {
            ...state.collectionOverrides,
            [collectionId]: {
              ...state.collectionOverrides[collectionId],
              name: trimmedName,
              emoji: emoji?.trim() || undefined,
            },
          },
        }));
      },

      deleteCollection: (collectionId) => {
        if (!collectionId || !canDeleteCollection(collectionId)) {
          return;
        }
        const ownerId = useCollaborationStore.getState().activeUserId;
        set((state) => {
          const { [collectionId]: _movies, ...byCollection } =
            state.byCollection;
          const { [collectionId]: _places, ...byPlaceCollection } =
            state.byPlaceCollection;
          return {
            byCollection,
            byPlaceCollection,
            collectionOverrides: {
              ...state.collectionOverrides,
              [collectionId]: {
                ...state.collectionOverrides[collectionId],
                deleted: true,
              },
            },
          };
        });
        useCollaborationStore.setState((state) => ({
          memberships: state.memberships.filter(
            (membership) => membership.collectionId !== collectionId,
          ),
          invitations: state.invitations.filter(
            (invitation) => invitation.collectionId !== collectionId,
          ),
        }));
        void import("@/lib/supabase/client").then(({ isSupabaseConfigured }) => {
          if (!isSupabaseConfigured()) return;
          void import("@/lib/repositories/cloud").then(
            ({ getCloudRepositories }) => {
              void getCloudRepositories()
                .lists.softDelete(collectionId, ownerId)
                .catch(() => {
                  /* local delete still applied */
                });
            },
          );
        });
      },

      setCollectionScope: (collectionId, scope) => {
        if (!collectionId || !canEditCollection(collectionId)) {
          return;
        }
        const ownerId = useCollaborationStore.getState().activeUserId;
        const activeCrewId = useCrewStore.getState().crew?.id ?? null;
        const crewId = resolveListCrewId(scope, activeCrewId);
        const crewMembers = useCrewStore.getState().members;
        const now = new Date().toISOString();

        set((state) => ({
          createdCollections: state.createdCollections.map((collection) =>
            collection.id === collectionId
              ? {
                  ...collection,
                  householdId: crewId,
                  updatedAt: now,
                  updatedBy: ownerId,
                }
              : collection,
          ),
        }));

        useCollaborationStore.setState((state) => {
          const without = state.memberships.filter(
            (membership) => membership.collectionId !== collectionId,
          );
          if (scope === "personal" || !crewId) {
            const ownerMembership = state.memberships.find(
              (membership) =>
                membership.collectionId === collectionId &&
                membership.userId === ownerId,
            ) ?? {
              id: `membership-${collectionId}-${ownerId}`,
              collectionId,
              userId: ownerId,
              role: "owner" as const,
              joinedAt: now,
            };
            return {
              memberships: [...without, ownerMembership],
            };
          }
          return {
            memberships: [
              ...without,
              ...crewMembers.map((member) => ({
                id: `membership-${collectionId}-${member.userId}`,
                collectionId,
                userId: member.userId,
                role:
                  member.role === "owner" && member.userId === ownerId
                    ? ("owner" as const)
                    : ("member" as const),
                joinedAt: member.joinedAt,
              })),
            ],
          };
        });

        void import("@/lib/supabase/client").then(({ isSupabaseConfigured }) => {
          if (!isSupabaseConfigured()) return;
          void import("@/lib/sync/cloud-sync-engine").then(
            async ({ cloudSyncEngine }) => {
              const collection = get().createdCollections.find(
                (entry) => entry.id === collectionId,
              );
              if (!collection) return;
              const list = {
                id: collection.id,
                ownerId: collection.ownerId ?? ownerId,
                crewId,
                name: collection.name,
                emoji: collection.emoji,
                description: collection.description ?? null,
                itemKind: collection.itemKind ?? "movie",
                archivedAt: collection.archivedAt ?? null,
                createdBy: collection.createdBy ?? ownerId,
                updatedBy: ownerId,
                createdAt: collection.createdAt ?? now,
                updatedAt: now,
                deletedAt: collection.deletedAt ?? null,
              };
              await cloudSyncEngine.enqueue({
                entityType: "collection",
                entityId: list.id,
                operation: "upsert",
                payload: list,
              });
            },
          );
        });
      },

      removeMovie: (collectionId, movieId) => {
        if (
          !collectionId ||
          !movieId ||
          !canEditCollection(collectionId)
        ) {
          return;
        }
        set((state) => {
          const currentOverride =
            state.collectionOverrides[collectionId] ?? {};
          return {
            byCollection: {
              ...state.byCollection,
              [collectionId]: (
                state.byCollection[collectionId] ?? EMPTY_LOCAL_ITEMS
              ).filter((item) => item.movie.id !== movieId),
            },
            collectionOverrides: {
              ...state.collectionOverrides,
              [collectionId]: {
                ...currentOverride,
                removedMovieIds: Array.from(
                  new Set([
                    ...(currentOverride.removedMovieIds ?? []),
                    movieId,
                  ]),
                ),
              },
            },
          };
        });
      },

      removePlace: (collectionId, placeId) => {
        if (
          !collectionId ||
          !placeId ||
          !canEditCollection(collectionId)
        ) {
          return;
        }
        set((state) => ({
          byPlaceCollection: {
            ...state.byPlaceCollection,
            [collectionId]: (
              state.byPlaceCollection[collectionId] ?? EMPTY_PLACE_ITEMS
            ).filter((item) => item.id !== placeId),
          },
        }));
        void (async () => {
          try {
            const { isSupabaseConfigured } = await import("@/lib/supabase/client");
            if (!isSupabaseConfigured()) return;
            const ownerId = useCollaborationStore.getState().activeUserId;
            const { getCloudRepositories } = await import(
              "@/lib/repositories/cloud"
            );
            await getCloudRepositories().listEntities.softDelete(
              collectionId,
              placeId,
              ownerId,
            );
          } catch {
            /* local removal still applied */
          }
        })();
      },

      updatePlace: async (collectionId, placeId, patch) => {
        if (
          !collectionId ||
          !placeId ||
          !patch.title.trim() ||
          !canEditCollection(collectionId)
        ) {
          return { ok: false, error: "Restaurant name is required." };
        }
        const now = new Date().toISOString();
        const ownerId = useCollaborationStore.getState().activeUserId;
        const attrs: PlaceAttrs = {
          locality: patch.locality?.trim() || undefined,
          address: patch.address?.trim() || undefined,
          cuisine: patch.cuisine?.trim() || undefined,
          priceLevel: patch.priceLevel?.trim() || undefined,
          rating: patch.rating,
        };
        let updatedItem: PickableItem | undefined;
        set((state) => {
          const items = state.byPlaceCollection[collectionId] ?? EMPTY_PLACE_ITEMS;
          const next = items.map((item) => {
            if (item.id !== placeId) return item;
            updatedItem = {
              ...item,
              title: patch.title.trim(),
              imageUrl: patch.imageUrl?.trim() || item.imageUrl,
              primaryUrl: patch.sourceUrl?.trim() || item.primaryUrl,
              attrs,
            };
            return updatedItem;
          });
          return {
            byPlaceCollection: {
              ...state.byPlaceCollection,
              [collectionId]: next,
            },
          };
        });
        if (!updatedItem) {
          return { ok: false, error: "Item not found." };
        }
        try {
          const { isSupabaseConfigured } = await import("@/lib/supabase/client");
          if (!isSupabaseConfigured()) {
            return { ok: true };
          }
          const { getCloudRepositories } = await import(
            "@/lib/repositories/cloud"
          );
          const repos = getCloudRepositories();
          await repos.entities.upsert({
            id: placeId,
            kind: "place",
            title: updatedItem.title,
            imageUrl: updatedItem.imageUrl,
            primaryUrl: updatedItem.primaryUrl ?? null,
            attrs: attrs as Record<string, unknown>,
            createdBy: ownerId,
            updatedBy: ownerId,
            createdAt: updatedItem.addedAt ?? now,
            updatedAt: now,
            deletedAt: null,
          });
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error:
              err instanceof Error ? err.message : "Could not update restaurant.",
          };
        }
      },

      getItems: (collectionId) => {
        if (!collectionId) return EMPTY_LOCAL_ITEMS;
        return get().byCollection[collectionId] ?? EMPTY_LOCAL_ITEMS;
      },

      getItem: (collectionId, movieId) => {
        if (!collectionId || !movieId) return undefined;
        return get()
          .getItems(collectionId)
          .find((item) => item.movie.id === movieId);
      },
    }),
    {
      name: getLocalCollectionsPersistName(null),
      version: 3,
      // Auth bootstrap hydrates the correct user-scoped bucket explicitly.
      skipHydration: true,
      partialize: (state) => ({
        byCollection: state.byCollection,
        byPlaceCollection: state.byPlaceCollection,
        createdCollections: state.createdCollections,
        collectionOverrides: state.collectionOverrides,
        captures: state.captures,
      }),
      migrate: (persisted, fromVersion) => {
        const data = (persisted ?? {}) as Partial<LocalCollectionStore> & {
          byProductCollection?: Record<string, PickableItem[]>;
        };
        const legacyProducts = data.byProductCollection ?? {};
        const legacyPlaces = data.byPlaceCollection ?? {};
        const mergedPlaces: Record<string, PickableItem[]> = { ...legacyPlaces };
        for (const [collectionId, items] of Object.entries(legacyProducts)) {
          const converted = items.map((item) => ({
            ...item,
            kind: "place" as const,
          }));
          mergedPlaces[collectionId] = [
            ...(mergedPlaces[collectionId] ?? []),
            ...converted,
          ];
        }
        const byCollection = Object.fromEntries(
          Object.entries(data.byCollection ?? {}).map(
            ([collectionId, items]) => [
              collectionId,
              items.map((item) => ({
                ...item,
                addedByUserId:
                  item.addedByUserId ??
                    useCollaborationStore.getState().activeUserId,
                addedAt:
                  item.addedAt ??
                  item.metadata?.savedAt ??
                  "2026-01-01T00:00:00.000Z",
              })),
            ],
          ),
        );
        const createdCollections = (data.createdCollections ?? EMPTY_CREATED_COLLECTIONS).map(
          (collection) => ({
            ...collection,
            itemKind:
              (collection.itemKind as string | undefined) === "product"
                ? "place"
                : collection.itemKind,
          }),
        );
        void fromVersion;
        return {
          ...data,
          byCollection,
          byPlaceCollection: mergedPlaces,
          createdCollections,
          collectionOverrides:
            data.collectionOverrides ?? EMPTY_COLLECTION_OVERRIDES,
          captures: (data.captures ?? EMPTY_CAPTURES).map(
            (capture) => ({
              ...capture,
              capturedByUserId:
                capture.capturedByUserId ??
                  useCollaborationStore.getState().activeUserId,
            }),
          ),
        };
      },
      merge: (persisted, current) => {
        const data = (persisted ?? {}) as Partial<LocalCollectionStore>;
        return {
          ...current,
          ...data,
          byCollection: data.byCollection ?? current.byCollection,
          byPlaceCollection:
            data.byPlaceCollection ?? current.byPlaceCollection,
          createdCollections:
            data.createdCollections ?? current.createdCollections,
          collectionOverrides:
            data.collectionOverrides ?? current.collectionOverrides,
          captures: data.captures ?? current.captures,
          // Scope is controlled by switchLocalCollectionScope, not storage.
          scopedUserId: current.scopedUserId,
        };
      },
    },
  ),
);

/** Clear in-memory collection state without touching another user's storage. */
export function clearLocalCollectionMemory(): void {
  useLocalCollectionStore.setState({
    ...EMPTY_MEMORY_STATE,
  });
}

/**
 * Persist + hydrate collection state for a single authenticated user.
 * Call on login, signup, session restore, and logout (userId = null).
 */
export async function switchLocalCollectionScope(
  userId: string | null,
): Promise<void> {
  const nextName = getLocalCollectionsPersistName(userId);
  const currentName =
    useLocalCollectionStore.persist.getOptions().name ??
    getLocalCollectionsPersistName(null);

  if (
    currentName === nextName &&
    useLocalCollectionStore.getState().scopedUserId === userId &&
    useLocalCollectionStore.persist.hasHydrated()
  ) {
    return;
  }

  // Point persistence at the target user before mutating memory so we never
  // write empty state over the previous user's bucket.
  useLocalCollectionStore.persist.setOptions({ name: nextName });
  clearLocalCollectionMemory();
  useLocalCollectionStore.setState({ scopedUserId: userId });
  await useLocalCollectionStore.persist.rehydrate();
  useLocalCollectionStore.setState({ scopedUserId: userId });
}

/** Merge server seed items with locally added movies (local wins on id clash). */
export function mergeCollectionItems(
  serverItems: CollectionMovie[],
  localItems: CollectionMovie[],
  removedMovieIds: string[] = [],
): CollectionMovie[] {
  const byId = new Map<string, CollectionMovie>();
  const removed = new Set(removedMovieIds);

  for (const item of serverItems) {
    if (!removed.has(item.movie.id)) byId.set(item.movie.id, item);
  }
  for (const item of localItems) {
    if (!removed.has(item.movie.id)) byId.set(item.movie.id, item);
  }

  return Array.from(byId.values());
}

/** Seed collections first, then user-created (no duplicates). */
export function mergeCollections(
  seed: Collection[],
  created: Collection[],
  overrides: Record<string, CollectionOverride> =
    EMPTY_COLLECTION_OVERRIDES,
): Collection[] {
  const byId = new Map<string, Collection>();
  for (const collection of seed) {
    byId.set(collection.id, collection);
  }
  for (const collection of created) {
    byId.set(collection.id, collection);
  }
  return Array.from(byId.values())
    .filter((collection) => !overrides[collection.id]?.deleted)
    .map((collection) => {
      const override = overrides[collection.id];
      return override
        ? {
            ...collection,
            name: override.name ?? collection.name,
            emoji: override.emoji ?? collection.emoji,
          }
        : collection;
    });
}
