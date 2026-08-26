export type ResolveUrlOptions = {
  fetchImpl?: typeof fetch;
  maxRedirects?: number;
  timeoutMs?: number;
};

export async function resolveRedirectChain(
  rawUrl: string,
  options: ResolveUrlOptions = {},
): Promise<string> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const maxRedirects = options.maxRedirects ?? 8;
  const timeoutMs = options.timeoutMs ?? 8000;
  let current = rawUrl;

  for (let hop = 0; hop < maxRedirects; hop++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(current, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; PickItBot/1.0; +https://pickit.app)",
          Accept: "text/html,application/xhtml+xml",
        },
      });
      clearTimeout(timer);

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) return current;
        current = new URL(location, current).toString();
        continue;
      }

      return response.url || current;
    } catch {
      clearTimeout(timer);
      return current;
    }
  }

  return current;
}
