import type { RestaurantSourceType } from "@/lib/places/ingest/types";

export type HtmlExtractInput = {
  html: string;
  resolvedUrl: string;
  sourceType: RestaurantSourceType;
};

export type HtmlExtractOutput = {
  name?: string;
  locality?: string;
  address?: string;
  cuisine?: string[];
  imageUrl?: string;
};

export function extractFromHtml(input: HtmlExtractInput): HtmlExtractOutput {
  const { html, resolvedUrl, sourceType } = input;
  const ogTitle =
    metaContent(html, "og:title") ||
    metaContent(html, "twitter:title") ||
    titleTag(html);
  const ogDescription =
    metaContent(html, "og:description") ||
    metaContent(html, "description") ||
    "";
  const imageUrl = absoluteUrl(
    metaContent(html, "og:image") || metaContent(html, "twitter:image") || "",
    resolvedUrl,
  );

  const jsonLd = extractJsonLdRestaurant(html);
  if (jsonLd) {
    return {
      name: jsonLd.name || ogTitle,
      address: jsonLd.address,
      locality: jsonLd.locality || parseLocalityFromAddress(jsonLd.address),
      cuisine: jsonLd.cuisine,
      imageUrl: jsonLd.imageUrl || imageUrl,
    };
  }

  if (sourceType === "google_maps") {
    return extractGoogleMapsHints(html, resolvedUrl, ogTitle, ogDescription, imageUrl);
  }

  if (sourceType === "zomato") {
    return {
      name: ogTitle,
      locality: parseZomatoLocality(ogTitle, ogDescription),
      cuisine: guessCuisineTags(`${ogTitle} ${ogDescription}`),
      imageUrl,
    };
  }

  return {
    name: ogTitle,
    locality: parseLocalityFromDescription(ogDescription),
    cuisine: guessCuisineTags(`${ogTitle} ${ogDescription}`),
    imageUrl,
  };
}

function extractJsonLdRestaurant(html: string): {
  name?: string;
  address?: string;
  locality?: string;
  cuisine?: string[];
  imageUrl?: string;
} | null {
  const scripts = html.match(
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  );
  if (!scripts) return null;

  for (const block of scripts) {
    const inner = block.replace(/[\s\S]*?>/, "").replace(/<\/script>/i, "");
    try {
      const parsed = JSON.parse(inner) as unknown;
      const nodes = flattenJsonLd(parsed);
      for (const node of nodes) {
        if (!isRestaurantNode(node)) continue;
        const record = node as Record<string, unknown>;
        const address = parsePostalAddress(record.address);
        const cuisine = parseCuisine(record.servesCuisine ?? record.cuisine);
        const image = parseImage(record.image);
        return {
          name: typeof record.name === "string" ? record.name : undefined,
          address: address.full,
          locality: address.locality,
          cuisine,
          imageUrl: image,
        };
      }
    } catch {
      /* try next block */
    }
  }
  return null;
}

function flattenJsonLd(value: unknown): unknown[] {
  if (Array.isArray(value)) return value.flatMap(flattenJsonLd);
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (Array.isArray(record["@graph"])) {
      return record["@graph"].flatMap(flattenJsonLd);
    }
    return [value];
  }
  return [];
}

function isRestaurantNode(node: unknown): boolean {
  if (!node || typeof node !== "object") return false;
  const type = (node as Record<string, unknown>)["@type"];
  if (typeof type === "string") {
    return /restaurant|foodestablishment|cafe|bakery|bar/i.test(type);
  }
  if (Array.isArray(type)) {
    return type.some(
      (entry) =>
        typeof entry === "string" &&
        /restaurant|foodestablishment|cafe|bakery|bar/i.test(entry),
    );
  }
  return false;
}

function parsePostalAddress(value: unknown): {
  full?: string;
  locality?: string;
} {
  if (typeof value === "string") {
    return { full: value, locality: parseLocalityFromAddress(value) };
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const parts = [
      record.streetAddress,
      record.addressLocality,
      record.addressRegion,
    ]
      .filter((part) => typeof part === "string")
      .map(String);
    return {
      full: parts.join(", ") || undefined,
      locality:
        typeof record.addressLocality === "string"
          ? record.addressLocality
          : undefined,
    };
  }
  return {};
}

function parseCuisine(value: unknown): string[] | undefined {
  if (typeof value === "string" && value.trim()) return [value.trim()];
  if (Array.isArray(value)) {
    const tags = value
      .filter((entry): entry is string => typeof entry === "string")
      .map((entry) => entry.trim())
      .filter(Boolean);
    return tags.length ? tags : undefined;
  }
  return undefined;
}

function parseImage(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    const first = value.find((entry) => typeof entry === "string");
    return typeof first === "string" ? first : undefined;
  }
  if (value && typeof value === "object") {
    const url = (value as Record<string, unknown>).url;
    return typeof url === "string" ? url : undefined;
  }
  return undefined;
}

function extractGoogleMapsHints(
  html: string,
  resolvedUrl: string,
  ogTitle: string,
  ogDescription: string,
  imageUrl: string,
): HtmlExtractOutput {
  const fromUrl = parseGoogleMapsPlaceFromUrl(resolvedUrl);
  const title = cleanGoogleMapsTitle(ogTitle) || fromUrl.name;
  return {
    name: title,
    locality:
      fromUrl.locality ||
      parseLocalityFromDescription(ogDescription) ||
      parseLocalityFromAddress(fromUrl.address),
    address: fromUrl.address,
    cuisine: guessCuisineTags(`${title} ${ogDescription}`),
    imageUrl,
  };
}

function parseGoogleMapsPlaceFromUrl(url: string): {
  name?: string;
  locality?: string;
  address?: string;
} {
  try {
    const parsed = new URL(url);
    const place = parsed.pathname.match(/\/place\/([^/]+)/i)?.[1];
    if (place) {
      const decoded = decodeURIComponent(place.replace(/\+/g, " "));
      const [name, ...rest] = decoded.split(",");
      return {
        name: name?.trim(),
        address: decoded.trim(),
        locality: rest.join(",").trim() || undefined,
      };
    }
    const q = parsed.searchParams.get("q");
    if (q) {
      const decoded = decodeURIComponent(q.replace(/\+/g, " "));
      const [name, ...rest] = decoded.split(",");
      return {
        name: name?.trim(),
        address: decoded.trim(),
        locality: rest.join(",").trim() || undefined,
      };
    }
  } catch {
    /* ignore */
  }
  return {};
}

function cleanGoogleMapsTitle(title: string): string | undefined {
  if (!title) return undefined;
  const cleaned = title
    .replace(/\s*-\s*Google Maps$/i, "")
    .replace(/\s*\|\s*Google Maps$/i, "")
    .trim();
  return cleaned || undefined;
}

function parseZomatoLocality(title: string, description: string): string | undefined {
  const fromTitle = title.split(",").slice(1).join(",").trim();
  if (fromTitle) return fromTitle;
  return parseLocalityFromDescription(description);
}

function parseLocalityFromDescription(description: string): string | undefined {
  const chunk = description.split(/[·|]/)[0]?.trim();
  if (!chunk || chunk.length > 80) return undefined;
  return chunk;
}

function parseLocalityFromAddress(address?: string): string | undefined {
  if (!address) return undefined;
  const parts = address.split(",").map((part) => part.trim()).filter(Boolean);
  if (parts.length >= 2) return parts[parts.length - 2];
  return parts[0];
}

function guessCuisineTags(haystack: string): string[] | undefined {
  const lower = haystack.toLowerCase();
  const tags = [
    "sushi",
    "pizza",
    "cafe",
    "coffee",
    "ramen",
    "thai",
    "indian",
    "chinese",
    "mexican",
    "italian",
    "burger",
    "bbq",
  ].filter((tag) => lower.includes(tag));
  if (!tags.length) return undefined;
  return tags.map((tag) => tag.charAt(0).toUpperCase() + tag.slice(1));
}

function metaContent(html: string, property: string): string {
  const patterns = [
    new RegExp(
      `<meta[^>]+(?:property|name)=["']${property}["'][^>]+content=["']([^"']+)["']`,
      "i",
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${property}["']`,
      "i",
    ),
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) return decodeHtml(match[1].trim());
  }
  return "";
}

function titleTag(html: string): string {
  const match = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  return match?.[1] ? decodeHtml(match[1].trim()) : "";
}

function absoluteUrl(maybe: string, base: string): string {
  if (!maybe) return "";
  try {
    return new URL(maybe, base).toString();
  } catch {
    return maybe;
  }
}

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}
