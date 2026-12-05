import { NextResponse } from "next/server";
import { installToken } from "@/lib/server/install";

/**
 * Hands the app the install token, once, and keeps it in a cookie the page's own scripts can read.
 *
 * A page on another site cannot read this response (no CORS header is sent) and cannot read our
 * cookie, so the token stays with the app. Every other API call has to present it as a header.
 */

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const token = await installToken();
  const res = NextResponse.json({ token });
  res.cookies.set("forge_token", token, {
    httpOnly: false,
    sameSite: "strict",
    path: "/",
    secure: new URL(req.url).protocol === "https:",
    maxAge: 60 * 60 * 24 * 365,
  });
  res.headers.set("Cache-Control", "no-store");
  return res;
}
