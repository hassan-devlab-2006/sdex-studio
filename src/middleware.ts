import { NextResponse, type NextRequest } from "next/server";

/**
 * Per-request CSP nonce.
 *
 * The editor ships inline scripts (Next's own RSC bootstrap and the theme restore), so the policy needs
 * either 'unsafe-inline' - which lets any injected inline script run - or a nonce. A nonce is the only way
 * to keep inline scripts working and still block injected ones.
 *
 * The nonce is put on the request as x-nonce (the root layout reads it for the theme script) and on the
 * response as the Content-Security-Policy header. Next picks the nonce up from that header and stamps its
 * own script tags with it. next.config.ts no longer sets a CSP; this is the single source of the policy.
 */
export function middleware(req: NextRequest) {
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
    "frame-src 'none'",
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

export const config = {
  // Pages only: static assets and the JSON APIs do not need a script policy and should not pay for middleware.
  matcher: ["/((?!api|_next|favicon.ico|icon.svg|icon.png|apple-icon.png|manifest.webmanifest|robots.txt).*)"],
};
