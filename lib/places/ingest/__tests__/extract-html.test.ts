import { describe, expect, it } from "vitest";
import { extractFromHtml } from "@/lib/places/ingest/extract-html";
import {
  isLowQualityRestaurantName,
  sanitizeDraftField,
  scoreRestaurantDraft,
} from "@/lib/places/ingest/validate-draft";

describe("validate-draft", () => {
  it("rejects generic Google/share host fragments as names", () => {
    expect(isLowQualityRestaurantName("Google Search")).toBe(true);
    expect(isLowQualityRestaurantName("share.google")).toBe(true);
    expect(sanitizeDraftField("Google Maps", "name")).toBeUndefined();
    expect(sanitizeDraftField("Trattoria Roma", "name")).toBe("Trattoria Roma");
  });

  it("scores plausible drafts above the confidence threshold", () => {
    const score = scoreRestaurantDraft({
      name: "Trattoria Roma",
      locality: "Indiranagar",
    });
    expect(score).toBeGreaterThanOrEqual(0.45);
  });
});

describe("extractFromHtml", () => {
  it("extracts structured Zomato restaurant metadata from JSON-LD", () => {
    const html = `
      <html>
        <head>
          <meta property="og:title" content="Copitas, Indiranagar, Bangalore" />
          <script type="application/ld+json">
            {
              "@context": "https://schema.org",
              "@type": "Restaurant",
              "name": "Copitas",
              "address": {
                "@type": "PostalAddress",
                "streetAddress": "12th Main",
                "addressLocality": "Indiranagar",
                "addressRegion": "Bangalore"
              },
              "servesCuisine": "Spanish"
            }
          </script>
        </head>
      </html>
    `;

    const extracted = extractFromHtml({
      html,
      resolvedUrl: "https://www.zomato.com/bangalore/copitas-indiranagar",
      sourceType: "zomato",
    });

    expect(extracted.name).toBe("Copitas");
    expect(extracted.locality).toBe("Indiranagar");
    expect(extracted.cuisine).toEqual(["Spanish"]);
  });
});
