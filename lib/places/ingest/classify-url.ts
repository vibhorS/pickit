import type { RestaurantSourceType } from "@/lib/places/ingest/types";

export function classifyRestaurantUrl(url: string): RestaurantSourceType {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return "web";
  }
  const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
  const path = parsed.pathname.toLowerCase();

  if (
    host === "maps.app.goo.gl" ||
    host === "goo.gl" ||
    host.includes("google.") &&
      (path.includes("/maps") ||
        path.includes("/place") ||
        parsed.searchParams.has("q") ||
        host === "maps.google.com")
  ) {
    return "google_maps";
  }
  if (host.includes("share.google")) {
    return "google_maps";
  }
  if (host.includes("zomato.")) {
    return "zomato";
  }
  return "web";
}
