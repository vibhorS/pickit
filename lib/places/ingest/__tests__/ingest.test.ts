import { describe, expect, it } from "vitest";
import { classifyRestaurantUrl } from "@/lib/places/ingest/classify-url";
import { ingestRestaurantUrl } from "@/lib/places/ingest";

function mockResponse(
  body: BodyInit | null,
  init: ResponseInit & { finalUrl?: string } = {},
): Response {
  const { finalUrl, ...responseInit } = init;
  const response = new Response(body, responseInit);
  if (finalUrl) {
    Object.defineProperty(response, "url", { value: finalUrl });
  }
  return response;
}

describe("ingestRestaurantUrl", () => {
  it("falls back to manual entry when extraction confidence is low", async () => {
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = String(input);
      if (init?.redirect === "manual" && url.includes("share.google/x")) {
        return mockResponse(null, {
          status: 302,
          headers: { location: "https://www.google.com/search?q=test" },
        });
      }
      return mockResponse(
        `<html><head><title>Google Search</title></head><body></body></html>`,
        {
          status: 200,
          finalUrl: "https://www.google.com/search?q=test",
        },
      );
    };

    const result = await ingestRestaurantUrl("https://share.google/x", {
      fetchImpl,
    });

    expect(result.ok).toBe(false);
    expect(result.draft.name).toBeUndefined();
    expect(result.message).toContain("couldn't read that link");
  });

  it("extracts a plausible restaurant from a generic website", async () => {
    const fetchImpl: typeof fetch = async () =>
      mockResponse(
        `<html><head>
          <meta property="og:title" content="Blue Bottle Coffee" />
          <meta property="og:description" content="Hayes Valley · Coffee" />
        </head></html>`,
        {
          status: 200,
          finalUrl: "https://example-cafe.com/menu",
        },
      );

    const result = await ingestRestaurantUrl("https://example-cafe.com/menu", {
      fetchImpl,
    });

    expect(result.ok).toBe(true);
    expect(result.draft.name).toBe("Blue Bottle Coffee");
    expect(classifyRestaurantUrl(result.resolvedUrl)).toBe("web");
  });
});

describe("classifyRestaurantUrl", () => {
  it("detects share.google as Google Maps", () => {
    expect(classifyRestaurantUrl("https://share.google/abc123")).toBe(
      "google_maps",
    );
  });
});
