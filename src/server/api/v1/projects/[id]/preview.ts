import { authReq } from "@/lib/server/guard";
import { NextResponse } from "next/server";
import { renderHtml } from "@/lib/render-html";

/** The project as one static HTML page (no scripts), so an agent can open it in any browser and screenshot it mid-build. ?screen=<view id> picks a screen of a multi-screen project. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project: p, blocked } = await authReq(id, req);
  if (blocked) return NextResponse.json({ error: "too many failed attempts, wait a minute" }, { status: 429 });
  if (!p) return NextResponse.json({ error: "missing or invalid API key" }, { status: 401 });
  return new NextResponse(renderHtml(p.ast, p.name, new URL(req.url).searchParams.get("screen") ?? undefined), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "content-security-policy": "default-src 'none'; img-src 'self' data: https:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com" } });
}
