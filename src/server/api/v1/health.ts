import { NextResponse } from "next/server";
import { installToken } from "@/lib/server/install";
import { FORGE_BUILD } from "@/lib/build";

export const dynamic = "force-dynamic";

/**
 * The liveness probe, and the one place the app can pick up its install token.
 *
 * `?token=1` answers with the token and keeps it in a cookie the page's own scripts can read. A page
 * on another site cannot read this response (no CORS header is sent) and cannot read our cookie, so
 * the token stays with the app; every other API call has to present it as a header.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const build = { ok: true, build: FORGE_BUILD, service: "forge" } as Record<string, unknown>;
  if (!url.searchParams.get("token")) return NextResponse.json(build);
  const token = await installToken();
  const res = NextResponse.json({ ...build, token });
  res.cookies.set("forge_token", token, {
    httpOnly: false,
    sameSite: "strict",
    path: "/",
    secure: url.protocol === "https:",
    maxAge: 60 * 60 * 24 * 365,
  });
  res.headers.set("Cache-Control", "no-store");
  return res;
}
