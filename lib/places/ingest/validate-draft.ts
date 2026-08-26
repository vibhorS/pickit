const GENERIC_TITLE_PATTERNS = [
  /^google\s*search$/i,
  /^google\s*maps$/i,
  /^share\.google$/i,
  /^maps\.google/i,
  /^zomato$/i,
  /^restaurant$/i,
  /^home$/i,
  /^untitled$/i,
];

const DOMAIN_FRAGMENT =
  /^(share\.google|google\.com|maps\.google|www\.google|goo\.gl|zomato\.com)$/i;

export function isLowQualityRestaurantName(value: string | undefined): boolean {
  if (!value?.trim()) return true;
  const trimmed = value.trim();
  if (trimmed.length < 2) return true;
  if (DOMAIN_FRAGMENT.test(trimmed)) return true;
  if (GENERIC_TITLE_PATTERNS.some((pattern) => pattern.test(trimmed))) {
    return true;
  }
  // URL path fragments often look like "place name - Google Search"
  if (/google search/i.test(trimmed) && trimmed.length < 40) return true;
  return false;
}

export function isLowQualityLocality(
  value: string | undefined,
  sourceUrl?: string,
): boolean {
  if (!value?.trim()) return true;
  const trimmed = value.trim();
  if (DOMAIN_FRAGMENT.test(trimmed)) return true;
  if (sourceUrl) {
    try {
      const host = new URL(sourceUrl).hostname.replace(/^www\./, "");
      if (trimmed.toLowerCase() === host.toLowerCase()) return true;
    } catch {
      /* ignore */
    }
  }
  return false;
}

export function sanitizeDraftField(
  value: string | undefined,
  kind: "name" | "locality" | "address",
  sourceUrl?: string,
): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  if (kind === "name" && isLowQualityRestaurantName(trimmed)) return undefined;
  if (
    (kind === "locality" || kind === "address") &&
    isLowQualityLocality(trimmed, sourceUrl)
  ) {
    return undefined;
  }
  return trimmed.slice(0, 240);
}

export function scoreRestaurantDraft(input: {
  name?: string;
  locality?: string;
  address?: string;
  cuisine?: string[];
  imageUrl?: string;
}): number {
  let score = 0;
  if (input.name && !isLowQualityRestaurantName(input.name)) score += 0.45;
  if (
    (input.locality && !isLowQualityLocality(input.locality)) ||
    (input.address && !isLowQualityLocality(input.address))
  ) {
    score += 0.35;
  }
  if (input.cuisine?.length) score += 0.1;
  if (input.imageUrl) score += 0.1;
  return Math.min(1, score);
}
