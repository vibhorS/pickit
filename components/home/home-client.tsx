"use client";

import Link from "next/link";
import { ArrowRight, UserRound } from "lucide-react";
import { useMemo } from "react";
import { FadeIn } from "@/components/ui/fade-in";
import { resolveCollectionCatalog } from "@/lib/collections/resolve-catalog";
import { collectionService } from "@/lib/services/collection-service";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { useAuthStore } from "@/store/auth-store";
import { useLocalCollectionStore } from "@/store/local-collection-store";
import { useCollaborationStore } from "@/store/collaboration-store";
import { useCollectionStatsList } from "@/store/collection-stats-selector";

export function HomeClient() {
  const profile = useAuthStore((state) => state.profile);
  const seedCollections = isSupabaseConfigured()
    ? []
    : collectionService.getAll();
  const createdCollections = useLocalCollectionStore(
    (state) => state.createdCollections,
  );
  const collectionOverrides = useLocalCollectionStore(
    (state) => state.collectionOverrides,
  );
  const byProductCollection = useLocalCollectionStore(
    (state) => state.byProductCollection,
  );
  const memberships = useCollaborationStore((state) => state.memberships);
  const activeUserId = useCollaborationStore((state) => state.activeUserId);

  const collections = useMemo(() => {
    const merged = resolveCollectionCatalog(
      seedCollections,
      createdCollections,
      collectionOverrides,
    );
    return merged.filter((collection) => {
      const collectionMemberships = memberships.filter(
        (membership) => membership.collectionId === collection.id,
      );
      return (
        collectionMemberships.length === 0 ||
        collectionMemberships.some(
          (membership) => membership.userId === activeUserId,
        )
      );
    });
  }, [
    activeUserId,
    collectionOverrides,
    createdCollections,
    memberships,
    seedCollections,
  ]);

  const recentCollections = useMemo(
    () => collections.slice(0, 3),
    [collections],
  );
  const stats = useCollectionStatsList(
    recentCollections.map((entry) => entry.id),
  );

  return (
    <div className="mx-auto flex min-h-[75vh] w-full max-w-xl flex-col px-1 pb-8">
      <FadeIn className="relative py-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-16 -top-16 size-56 rounded-full bg-netflix-red/10 blur-3xl"
        />
        <div className="relative">
          <div className="flex items-start justify-between gap-3">
            <p className="text-3xl font-bold tracking-[-0.04em] text-white">
              PickIt<span className="text-netflix-red">.</span>
            </p>
            <Link
              href="/profile"
              prefetch
              aria-label="Profile"
              className="inline-flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-white/[0.06] text-white transition hover:bg-white/[0.1]"
            >
              {profile?.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profile.avatarUrl}
                  alt=""
                  className="size-full object-cover"
                />
              ) : profile?.displayName ? (
                <span
                  className="flex size-full items-center justify-center text-sm font-semibold"
                  style={{ backgroundColor: profile.color }}
                >
                  {profile.displayName.slice(0, 1).toUpperCase()}
                </span>
              ) : (
                <UserRound
                  className="size-5"
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
              )}
            </Link>
          </div>
          <h1 className="mt-6 text-4xl font-bold leading-[1.02] tracking-[-0.04em] text-white">
            Save it. Decide later.
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-netflix-muted">
            Keep what you discover in lists. Pick when you&apos;re ready.
          </p>

          <div className="mt-8 grid gap-3">
            <Link
              href="/decide"
              prefetch
              className="btn-primary inline-flex min-h-14 w-full flex-col items-center justify-center gap-0.5 px-7 py-3 text-base shadow-[var(--shadow-elevated)]"
            >
              <span className="inline-flex items-center gap-2 font-semibold tracking-tight">
                Decide
                <ArrowRight className="size-4" aria-hidden="true" />
              </span>
              <span className="text-[0.7rem] font-medium tracking-wide text-white/70">
                What are you picking today?
              </span>
            </Link>

            <Link
              href="/save"
              prefetch
              className="group inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-sm font-medium text-white/90 transition hover:bg-white/[0.06]"
            >
              Save something new
            </Link>
          </div>

          <section className="mt-8">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-netflix-red">
                Recent lists
              </p>
              <Link
                href="/collections"
                prefetch
                className="text-xs font-medium text-netflix-muted transition hover:text-white"
              >
                View all →
              </Link>
            </div>
            <div className="mt-3 space-y-3">
              {recentCollections.length === 0 ? (
                <p className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-4 text-sm text-netflix-muted">
                  No lists yet. Save something to start a list.
                </p>
              ) : (
                recentCollections.map((collection, index) => {
                  const stat = stats[index];
                  const kind = collection.itemKind ?? "movie";
                  const itemCount =
                    kind === "product"
                      ? (byProductCollection[collection.id]?.length ?? 0)
                      : (stat?.totalMovies ?? 0);
                  const countLabel =
                    kind === "product"
                      ? itemCount === 1
                        ? "1 item"
                        : `${itemCount} items`
                      : itemCount === 1
                        ? "1 movie"
                        : `${itemCount} movies`;
                  return (
                    <Link
                      key={collection.id}
                      href={`/collection/${collection.id}`}
                      className="block rounded-2xl border border-white/10 bg-netflix-surface p-4 transition hover:bg-white/[0.05]"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xl" aria-hidden="true">
                          {collection.emoji}
                        </span>
                        <p className="truncate text-base font-semibold text-white">
                          {collection.name}
                        </p>
                      </div>
                      <p className="mt-2 text-sm text-netflix-muted">
                        {countLabel}
                      </p>
                    </Link>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </FadeIn>
    </div>
  );
}
