import type { Collection, CollectionMembership } from "@/lib/types";
import type { CollectionMovie } from "@/lib/services/movie-service";

/**
 * Same access rule Home + Movie Night already use:
 * show lists the active user can see (no membership, or membership includes them).
 * Does not filter by who added items — the full list is the decision pool.
 */
export function isCollectionAccessibleToUser(
  collectionId: string,
  memberships: CollectionMembership[],
  activeUserId: string,
): boolean {
  const collectionMemberships = memberships.filter(
    (membership) => membership.collectionId === collectionId,
  );
  return (
    collectionMemberships.length === 0 ||
    collectionMemberships.some(
      (membership) => membership.userId === activeUserId,
    )
  );
}

export type AccessibleListCard = {
  collection: Collection;
  items: CollectionMovie[];
  movieCount: number;
};

export function buildAccessibleListCards(input: {
  collections: Collection[];
  itemsByCollectionId: Map<string, CollectionMovie[]>;
  memberships: CollectionMembership[];
  activeUserId: string;
  /** When true, omit empty lists (decision UIs). */
  requireMovies?: boolean;
}): AccessibleListCard[] {
  const requireMovies = input.requireMovies ?? true;
  return input.collections
    .map((collection) => {
      const items = input.itemsByCollectionId.get(collection.id) ?? [];
      return {
        collection,
        items,
        movieCount: items.length,
      };
    })
    .filter((card) => {
      if (requireMovies && card.movieCount <= 0) return false;
      return isCollectionAccessibleToUser(
        card.collection.id,
        input.memberships,
        input.activeUserId,
      );
    });
}
