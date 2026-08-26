import { NextResponse } from "next/server";

export const runtime = "nodejs";

type ExtractBody = {
  url?: string;
};

/**
 * Best-effort Open Graph extraction for product URLs.
 * Always safe to fail — callers provide a manual fallback.
 */
export async function POST(request: Request) {
  let body: ExtractBody;
  try {
    body = (await request.json()) as ExtractBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const raw = typeof body.url === "string" ? body.url.trim() : "";
  let parsed: URL;
  try {
    parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("bad protocol");
    }
  } catch {
    return NextResponse.json({ error: "Enter a valid http(s) URL." }, { status: 400 });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(parsed.toString(), {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; PickItBot/1.0; +https://pickit.app)",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
    });
    clearTimeout(timer);
    if (!res.ok) {
      return NextResponse.json({
        ok: false,
        title: guessTitleFromUrl(parsed),
        imageUrl: "",
        productUrl: parsed.toString(),
        store: parsed.hostname.replace(/^www\./, ""),
      });
    }
    const html = (await res.text()).slice(0, 400_000);
    const title =
      metaContent(html, "og:title") ||
      metaContent(html, "twitter:title") ||
      titleTag(html) ||
      guessTitleFromUrl(parsed);
    const imageUrl =
      metaContent(html, "og:image") ||
      metaContent(html, "twitter:image") ||
      "";
    return NextResponse.json({
      ok: true,
      title: decodeHtml(title).slice(0, 200),
      imageUrl: absoluteUrl(imageUrl, parsed),
      productUrl: parsed.toString(),
      store: parsed.hostname.replace(/^www\./, ""),
    });
  } catch {
    return NextResponse.json({
      ok: false,
      title: guessTitleFromUrl(parsed),
      imageUrl: "",
      productUrl: parsed.toString(),
      store: parsed.hostname.replace(/^www\./, ""),
    });
  }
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
    if (match?.[1]) return match[1].trim();
  }
  return "";
}

function titleTag(html: string): string {
  const match = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  return match?.[1]?.trim() ?? "";
}

function guessTitleFromUrl(url: URL): string {
  const last = url.pathname.split("/").filter(Boolean).pop() ?? url.hostname;
  return decodeURIComponent(last.replace(/[-_]+/g, " ")).slice(0, 120);
}

function absoluteUrl(maybe: string, base: URL): string {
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
