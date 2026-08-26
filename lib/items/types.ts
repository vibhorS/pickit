/**
 * Typed pickable items — movies stay on the existing Movie path;
 * products/places use entities. Decision engines consume opaque ids + kind.
 */

export type ItemKind = "movie" | "product" | "place";

export type ProductAttrs = {
  brand?: string;
  productName?: string;
  /** Store / retailer label when known. */
  store?: string;
};

export type PlaceAttrs = {
  address?: string;
  cuisine?: string;
  mapsUrl?: string;
};

export type PickableItem = {
  id: string;
  kind: ItemKind;
  title: string;
  imageUrl: string;
  primaryUrl?: string;
  /** Kind-specific payload. */
  attrs?: ProductAttrs | PlaceAttrs | Record<string, unknown>;
  addedByUserId?: string;
  addedAt?: string;
  metadata?: Record<string, unknown>;
};

export type CloudEntity = {
  id: string;
  kind: "product" | "place";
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
  return value === "movie" || value === "product" || value === "place";
}

export function defaultEmojiForKind(kind: ItemKind): string {
  if (kind === "product") return "👟";
  if (kind === "place") return "🍜";
  return "🎬";
}

export function labelForKind(kind: ItemKind): string {
  if (kind === "product") return "Sneakers";
  if (kind === "place") return "Restaurants";
  return "Movies";
}
