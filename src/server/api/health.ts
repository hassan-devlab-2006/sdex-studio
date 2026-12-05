import { readFileSync } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";

// This route must answer from the running server, never from a cached response.
export const dynamic = "force-dynamic";

/**
 * The id `next build` wrote for this exact build.
 *
 * The desktop app stamps it into the package as build-id.txt and hands it to the server as
 * FORGE_BUILD_ID, so a packaged app can prove which code it is serving. If neither is there the
 * answer is "unknown" rather than an error: an unknown id is a fact the caller can report.
 */
function buildId(): string {
  const fromEnv = (process.env.FORGE_BUILD_ID || "").trim();
  if (fromEnv) return fromEnv;
  for (const candidate of ["build-id.txt", path.join(".next", "BUILD_ID")]) {
    try {
      const value = readFileSync(path.join(process.cwd(), candidate), "utf8").trim();
      if (value) return value;
    } catch {
      // Try the next place the id can live.
    }
  }
  return "unknown";
}

export async function GET() {
  return NextResponse.json(
    { ok: true, buildId: buildId(), uptimeSeconds: Math.round(process.uptime()) },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
