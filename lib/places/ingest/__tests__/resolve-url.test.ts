import { describe, expect, it } from "vitest";
import { resolveRedirectChain } from "@/lib/places/ingest/resolve-url";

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

describe("resolveRedirectChain", () => {
  it("follows Google Maps short/share redirects server-side", async () => {
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.includes("share.google/abc")) {
        return mockResponse(null, {
          status: 302,
          headers: { location: "https://maps.app.goo.gl/xyz" },
        });
      }
      if (url.includes("maps.app.goo.gl/xyz")) {
        return mockResponse("<html></html>", {
          status: 200,
          headers: { "content-type": "text/html" },
          finalUrl: "https://maps.app.goo.gl/xyz",
        });
      }
      throw new Error(`unexpected url ${url} ${init?.method}`);
    };

    const resolved = await resolveRedirectChain(
      "https://share.google/abc",
      { fetchImpl, timeoutMs: 5000 },
    );

    expect(resolved).toContain("maps.app.goo.gl/xyz");
  });

  it("returns the last url when redirect chain ends", async () => {
    const fetchImpl: typeof fetch = async () =>
      mockResponse("ok", {
        status: 200,
        finalUrl: "https://www.zomato.com/bangalore/some-place",
      });

    const resolved = await resolveRedirectChain("https://zoma.to/abc", {
      fetchImpl,
    });
    expect(resolved).toBe("https://www.zomato.com/bangalore/some-place");
  });
});
