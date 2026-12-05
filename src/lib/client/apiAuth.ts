/**
 * The app's own API calls carry the install token.
 *
 * The token lives in a cookie the server set, so the page can read it but another site cannot. Every
 * same-origin /api request gets it as a header; the first call waits for the token to arrive, so a
 * page that fetches immediately after load does not race the cookie.
 */

/** The bootstrap: the health route answers with the token when asked, so no extra function is needed. */
const TOKEN_PATH = "/api/v1/health";
const TOKEN_URL = "/api/v1/health?token=1";

let primed: Promise<void> | null = null;

function readCookie(name: string): string {
  const row = document.cookie.split("; ").find((item) => item.startsWith(`${name}=`));
  return row ? decodeURIComponent(row.slice(name.length + 1)) : "";
}

function prime(): Promise<void> {
  if (!primed) {
    primed = fetch(TOKEN_URL, { credentials: "same-origin", cache: "no-store" })
      .then(() => undefined)
      .catch(() => undefined);
  }
  return primed;
}

export function installApiToken(): void {
  if (typeof window === "undefined") return;
  const marker = window as unknown as { __forgeApiToken?: boolean };
  if (marker.__forgeApiToken) return;
  marker.__forgeApiToken = true;
  const original = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    let url: URL;
    try {
      url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, window.location.href);
    } catch {
      return original(input as RequestInfo, init);
    }
    if (url.origin !== window.location.origin || !url.pathname.startsWith("/api/") || url.pathname === TOKEN_PATH) {
      return original(input as RequestInfo, init);
    }
    await prime();
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    const token = readCookie("forge_token");
    if (token) headers.set("x-forge-token", token);
    return original(input as RequestInfo, { ...init, headers });
  };
  void prime();
}
