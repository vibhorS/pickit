import type { CollectionMovie } from "@/lib/services/movie-service";
import type { ItemKind, PickableItem, PlaceAttrs } from "@/lib/items/types";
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

export function placeAttrs(item: PickableItem): PlaceAttrs {
  return (item.attrs ?? {}) as PlaceAttrs;
}

export function positiveChoiceLabel(kind: ItemKind): string {
  if (kind === "place") return "Eat here";
  return "Watch";
}

export function passChoiceLabel(kind: ItemKind): string {
  if (kind === "place") return "Not tonight";
  return "Pass";
}

export function supportsMaybeChoice(kind: ItemKind): boolean {
  return kind === "movie";
}

export function placeLocality(item: PickableItem): string | undefined {
  const attrs = placeAttrs(item);
  return attrs.locality || attrs.address;
}

export function placeCuisineLabel(item: PickableItem): string | undefined {
  const attrs = placeAttrs(item);
  if (attrs.cuisine) return attrs.cuisine;
  if (attrs.cuisines?.length) return attrs.cuisines.join(" · ");
  return undefined;
}
