import { NextResponse, type NextRequest } from "next/server";

/**
 * Per-request CSP nonce, and the guard on the local API.
 *
 * The editor ships inline scripts (Next's own RSC bootstrap and the theme restore), so the policy needs
 * either 'unsafe-inline' - which lets any injected inline script run - or a nonce. A nonce is the only way
 * to keep inline scripts working and still block injected ones. The nonce goes on the request as
 * x-nonce (the root layout reads it for the theme script) and on the response as the CSP header.
 *
 * The guard answers one specific hole: on a desktop install the server listens on the user's own
 * machine, so any page in the user's browser could otherwise reach it. A request that a browser made
 * has to come from our own origin and carry the install token; a request from a program (no browser
 * markers at all: curl, an agent, the MCP client) keeps using its own API key, which is how those
 * clients authenticate.
 */

function withNonce(req: NextRequest): NextResponse {
  const nonce = crypto.randomUUID().replace(/-/g, "");
  const dev = process.env.NODE_ENV !== "production";
  const csp = [
    "default-src 'self'",
    // 'strict-dynamic' makes the nonced bootstrap the only way to load scripts; hosts listed here are ignored by
    // browsers that support it, and are kept for the ones that do not.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' blob:${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self' blob: data:" + (dev ? " ws: wss:" : ""),
    "media-src 'self' blob: data:",
    "worker-src 'self' blob:",
    "frame-src http://127.0.0.1:* https://*.vercel.run",
    "frame-ancestors 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "form-action 'self'",
  ].join("; ");

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  const res = NextResponse.next({ request: { headers: requestHeaders } });
  res.headers.set("Content-Security-Policy", csp);
  return res;
}


/** Routes a browser reaches without a header: an image tag and an event stream cannot send one. */
const HEADERLESS = [/^\/api\/v1\/health$/, /^\/api\/img\//, /^\/api\/v1\/ws\/[^/]+\/events$/];

function browserMade(req: NextRequest): boolean {
  return Boolean(req.headers.get("sec-fetch-site") || req.headers.get("sec-fetch-mode") || req.headers.get("origin"));
}

function fromOurOwnPage(req: NextRequest): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return false;
  const origin = req.headers.get("origin");
  // The host we were actually reached on, not the one the server was configured with: a desktop app
  // may be asked for 127.0.0.1 while the page believes it is localhost.
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
  if (!origin) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function apiGuard(req: NextRequest): NextResponse | null {
  if (!browserMade(req)) return null;
  if (!fromOurOwnPage(req)) return NextResponse.json({ error: "cross-origin request refused" }, { status: 403 });
  // The deployed app is one origin behind Vercel's own rules; the token is what a local install needs.
  if (process.env.VERCEL) return null;
  if (HEADERLESS.some((pattern) => pattern.test(req.nextUrl.pathname))) return null;
  const header = req.headers.get("x-forge-token") ?? "";
  const cookie = req.cookies.get("forge_token")?.value ?? "";
  if (!cookie || header !== cookie) return NextResponse.json({ error: "missing install token" }, { status: 401 });
  return null;
}

export default function proxy(req: NextRequest) {
  if (req.nextUrl.pathname.startsWith("/api/")) {
    const blocked = apiGuard(req);
    if (blocked) return blocked;
    return NextResponse.next();
  }
  return withNonce(req);
}

export const config = {
  matcher: ["/((?!_next|favicon.ico|icon.svg|icon.png|apple-icon.png|manifest.webmanifest|robots.txt).*)"],
};
