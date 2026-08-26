import type { CollectionMovie } from "@/lib/services/movie-service";
import type { ItemKind, PickableItem, ProductAttrs } from "@/lib/items/types";
import type { Movie } from "@/lib/types";

export function movieToPickable(item: CollectionMovie): PickableItem {
  return {
    id: item.movie.id,
    kind: "movie",
    title: item.movie.title,
    imageUrl: item.movie.posterUrl ?? "",
    addedByUserId: item.addedByUserId,
    addedAt: item.addedAt,
    metadata: item.metadata as Record<string, unknown> | undefined,
  };
}

export function pickableToMovieStub(item: PickableItem): Movie | null {
  if (item.kind !== "movie") return null;
  return {
    id: item.id,
    title: item.title,
    year: 0,
    runtime: 0,
    rating: 0,
    genres: [],
    overview: "",
    posterUrl: item.imageUrl,
    mediaType: "movie",
  };
}

export function productAttrs(item: PickableItem): ProductAttrs {
  return (item.attrs ?? {}) as ProductAttrs;
}

export function positiveChoiceLabel(kind: ItemKind): string {
  return kind === "movie" ? "Watch" : "Want";
}

export function passChoiceLabel(_kind: ItemKind): string {
  return "Pass";
}
