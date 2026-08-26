import { classifyRestaurantUrl } from "@/lib/places/ingest/classify-url";
import { extractFromHtml } from "@/lib/places/ingest/extract-html";
import { resolveRedirectChain } from "@/lib/places/ingest/resolve-url";
import type { IngestResult, RestaurantDraft } from "@/lib/places/ingest/types";
import {
  sanitizeDraftField,
  scoreRestaurantDraft,
} from "@/lib/places/ingest/validate-draft";

export type IngestRestaurantOptions = {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

export async function ingestRestaurantUrl(
  rawUrl: string,
  options: IngestRestaurantOptions = {},
): Promise<IngestResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 8000;

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("bad protocol");
    }
  } catch {
    return {
      ok: false,
      resolvedUrl: rawUrl,
      draft: {
        sourceUrl: rawUrl,
        sourceType: "manual",
        confidence: 0,
      },
      message: "Enter a valid http(s) URL.",
    };
  }

  const resolvedUrl = await resolveRedirectChain(parsed.toString(), {
    fetchImpl,
    timeoutMs,
  });
  const sourceType = classifyRestaurantUrl(resolvedUrl);

  let html = "";
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const response = await fetchImpl(resolvedUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; PickItBot/1.0; +https://pickit.app)",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
    });
    clearTimeout(timer);
    if (response.ok) {
      html = (await response.text()).slice(0, 500_000);
    }
  } catch {
    html = "";
  }

  const extracted = html
    ? extractFromHtml({ html, resolvedUrl, sourceType })
    : {};

  const draft = buildValidatedDraft({
    extracted,
    resolvedUrl,
    sourceType,
  });

  const confidence = scoreRestaurantDraft(draft);
  const ok =
    confidence >= 0.45 &&
    Boolean(draft.name) &&
    Boolean(draft.locality || draft.address);

  return {
    ok,
    resolvedUrl,
    draft: {
      ...draft,
      confidence,
    },
    message: ok
      ? undefined
      : "We couldn't read that link — add the restaurant details and save it anyway.",
  };
}

function buildValidatedDraft(input: {
  extracted: {
    name?: string;
    locality?: string;
    address?: string;
    cuisine?: string[];
    imageUrl?: string;
  };
  resolvedUrl: string;
  sourceType: RestaurantDraft["sourceType"];
}): RestaurantDraft {
  const name = sanitizeDraftField(input.extracted.name, "name", input.resolvedUrl);
  const locality = sanitizeDraftField(
    input.extracted.locality,
    "locality",
    input.resolvedUrl,
  );
  const address = sanitizeDraftField(
    input.extracted.address,
    "address",
    input.resolvedUrl,
  );
  const imageUrl = input.extracted.imageUrl?.trim() || undefined;
  const cuisine = input.extracted.cuisine?.filter(Boolean);

  return {
    name,
    locality,
    address,
    cuisine,
    imageUrl,
    sourceUrl: input.resolvedUrl,
    sourceType: input.sourceType,
  };
}

export async function normalizeDraftWithAi(
  draft: RestaurantDraft,
  pageText: string,
): Promise<RestaurantDraft> {
  if (!pageText.trim() || draft.confidence && draft.confidence >= 0.7) {
    return draft;
  }
  try {
    const { getAIService } = await import("@/lib/ai");
    const ai = getAIService();
    if (!ai.isConfigured()) return draft;

    const { data: result } = await ai.completeJson<{
      name?: string;
      locality?: string;
      address?: string;
      cuisine?: string[];
    }>({
      messages: [
        {
          role: "system",
          content:
            "Extract restaurant fields from page text. Return JSON only. Never invent a name from a domain or URL slug.",
        },
        {
          role: "user",
          content: `URL: ${draft.sourceUrl}\nSource: ${draft.sourceType}\n\nPage text:\n${pageText.slice(0, 6000)}`,
        },
      ],
      temperature: 0.1,
      maxTokens: 300,
    });

    const merged = buildValidatedDraft({
      extracted: {
        name: result.name ?? draft.name,
        locality: result.locality ?? draft.locality,
        address: result.address ?? draft.address,
        cuisine: result.cuisine ?? draft.cuisine,
        imageUrl: draft.imageUrl,
      },
      resolvedUrl: draft.sourceUrl,
      sourceType: draft.sourceType,
    });

    return {
      ...merged,
      confidence: scoreRestaurantDraft(merged),
    };
  } catch {
    return draft;
  }
}
