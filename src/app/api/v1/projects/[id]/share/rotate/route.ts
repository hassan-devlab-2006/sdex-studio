import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { authorize, getProject, hydrate, writeProject } from "@/lib/server/store";
import { CORS } from "@/lib/server/oauth";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Kill a project's share link.
 *
 * Two ways in: the project key (Bearer), for whoever owns the build, or the server-side
 * ADMIN_SECRET, which exists so an orphaned record with no key in hand can still be cleared.
 * ADMIN_SECRET is read from the environment and never sent to a client.
 * The old link stops working immediately; the next share mints a fresh token.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await hydrate(id);
  const bearer = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const admin = process.env.ADMIN_SECRET ?? "";
  const presented = req.headers.get("x-admin-secret") ?? "";
  const same = (a: string, b: string) => crypto.timingSafeEqual(crypto.createHash("sha256").update(a).digest(), crypto.createHash("sha256").update(b).digest());
  const isAdmin = Boolean(admin) && same(presented, admin);
  const p = getProject(id);
  if (!p) return NextResponse.json({ error: "unknown project" }, { status: 404, headers: CORS });
  if (!isAdmin && !authorize(id, `Bearer ${bearer}`)) {
    return NextResponse.json({ error: "project key required, or the admin secret" }, { status: 401, headers: CORS });
  }
  const had = Boolean(p.share);
  const next = writeProject(id, (x) => {
    x.share = "";
  });
  return NextResponse.json(
    { projectId: id, hadShareToken: had, rotated: true, share: next?.share ?? "", how: "The old link no longer works. Share the project again to mint a new one." },
    { headers: CORS },
  );
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
