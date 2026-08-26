/**
 * Typed pickable items — movies stay on the existing Movie path;
 * places use entities. Decision engines consume opaque ids + kind.
 */

export type ItemKind = "movie" | "place";

export type PlaceAttrs = {
  /** Street address or neighborhood. */
  address?: string;
  /** City / locality label. */
  locality?: string;
  /** Primary cuisine or category. */
  cuisine?: string;
  /** Additional cuisine tags when available. */
  cuisines?: string[];
  /** e.g. "$$", "Moderate", "₹₹₹" */
  priceLevel?: string;
  priceText?: string;
  /** Rating text or number when known. */
  rating?: string | number;
  latitude?: number;
  longitude?: number;
  mapsUrl?: string;
  /** Source/provider label (e.g. Google Maps, Zomato). */
  source?: string;
};

export type PickableItem = {
  id: string;
  kind: ItemKind;
  title: string;
  imageUrl: string;
  primaryUrl?: string;
  attrs?: PlaceAttrs | Record<string, unknown>;
  addedByUserId?: string;
  addedAt?: string;
  metadata?: Record<string, unknown>;
};

export type CloudEntity = {
  id: string;
  kind: "place";
  title: string;
  imageUrl: string;
  primaryUrl: string | null;
  attrs: Record<string, unknown>;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
};

export type CloudListEntity = {
  id?: string;
  listId: string;
  entityId: string;
  metadata?: Record<string, unknown>;
  note?: string | null;
  addedByUserId: string;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
};

export function isItemKind(value: unknown): value is ItemKind {
  return value === "movie" || value === "place";
}

export function defaultEmojiForKind(kind: ItemKind): string {
  if (kind === "place") return "🍽️";
  return "🎬";
}

export function labelForKind(kind: ItemKind): string {
  if (kind === "place") return "Restaurants";
  return "Movies";
}
