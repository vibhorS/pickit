import { NextResponse } from "next/server";
import {
  ingestRestaurantUrl,
  normalizeDraftWithAi,
} from "@/lib/places/ingest";

export const runtime = "nodejs";

type ExtractBody = {
  url?: string;
};

export async function POST(request: Request) {
  let body: ExtractBody;
  try {
    body = (await request.json()) as ExtractBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const raw = typeof body.url === "string" ? body.url.trim() : "";
  if (!raw) {
    return NextResponse.json({ error: "Enter a URL." }, { status: 400 });
  }

  const result = await ingestRestaurantUrl(raw);

  let draft = result.draft;
  if (!result.ok && result.resolvedUrl) {
    try {
      const pageRes = await fetch(result.resolvedUrl, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; PickItBot/1.0; +https://pickit.app)",
        },
      });
      if (pageRes.ok) {
        const text = (await pageRes.text()).replace(/<[^>]+>/g, " ").slice(0, 8000);
        draft = await normalizeDraftWithAi(draft, text);
      }
    } catch {
      /* keep structured draft */
    }
  }

  const ok =
    Boolean(draft.name) &&
    Boolean(draft.locality || draft.address) &&
    (draft.confidence ?? 0) >= 0.45;

  return NextResponse.json({
    ok,
    draft,
    resolvedUrl: result.resolvedUrl,
    message: ok
      ? undefined
      : result.message ??
        "We couldn't read that link — add the restaurant details and save it anyway.",
  });
}
