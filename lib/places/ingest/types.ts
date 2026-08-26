export type RestaurantSourceType =
  | "google_maps"
  | "zomato"
  | "web"
  | "manual";

export type RestaurantDraft = {
  name?: string;
  locality?: string;
  address?: string;
  cuisine?: string[];
  imageUrl?: string;
  sourceUrl: string;
  sourceType: RestaurantSourceType;
  confidence?: number;
};

export type IngestResult = {
  ok: boolean;
  draft: RestaurantDraft;
  resolvedUrl: string;
  message?: string;
};
