/**
 * The address an OpenAI-compatible endpoint lives at, normalized and checked.
 *
 * It is kept apart from the key record because it is the one piece of the custom provider that can be
 * decided without touching storage, a network or a session: the test that proves plain http never
 * carries a key off this machine imports this file and nothing else.
 */

/**
 * An OpenAI-compatible base URL, normalized. The person types the address the client library would
 * take: `http://localhost:11434/v1`, not a full path to a completion. Loopback is allowed over plain
 * HTTP because a model running on this machine has no certificate to present and never leaves it.
 */
export function normalizeBaseUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.protocol === "http:") {
    const local = ["localhost", "127.0.0.1", "[::1]", "0.0.0.0", "host.docker.internal"].includes(url.hostname);
    if (!local) return null;
  }
  return url.toString().replace(/\/+$/, "");
}
