import type { NextConfig } from "next";

/**
 * Security headers for every response.
 * The Content-Security-Policy is NOT set here: src/middleware.ts emits a per-request policy with a nonce,
 * so inline scripts keep working while injected ones are blocked. Everything else lives here.
 * API responses carry project data, API keys and OAuth tokens: never let a shared cache keep them.
 */
const NO_STORE = [
  { key: "Cache-Control", value: "no-store, max-age=0" },
  { key: "Vary", value: "Authorization" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The desktop shell runs the Next server from inside the app bundle.
  output: "standalone",
  // Local data and installer artifacts are not runtime dependencies. Dynamic filesystem access in
  // route handlers otherwise makes Next trace the project tree and copy private data into the app.
  outputFileTracingExcludes: {
    "/*": ["./.forge-data/**/*", "./release/**/*", "./release-nsis-final/**/*"],
    "next-server": ["./.forge-data/**/*", "./release/**/*", "./release-nsis-final/**/*"],
  },
  // Types are a real gate, just not this one: `npx tsc --noEmit` runs before every deploy and in
  // CI. Next's in-build type check runs tsc a second time inside the build process, and on this
  // 2 GB box that pass is what the OOM killer takes.
  typescript: { ignoreBuildErrors: true },
  poweredByHeader: false,
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-DNS-Prefetch-Control", value: "off" },
          { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
        ],
      },
      // Project data, keys and tokens: per-user responses must not be cacheable anywhere.
      { source: "/api/v1/:path*", headers: NO_STORE },
      { source: "/api/v1", headers: NO_STORE },
      { source: "/api/mcp", headers: NO_STORE },
      { source: "/api/upload", headers: NO_STORE },
      // /api/img/:path* is deliberately NOT covered: uploaded images are immutable and cache for a year.
      { source: "/oauth/:path*", headers: [{ key: "Cache-Control", value: "no-store, max-age=0" }, { key: "Vary", value: "Origin" }] },
    ];
  },
};

export default nextConfig;
