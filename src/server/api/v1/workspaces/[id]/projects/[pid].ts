import { NextResponse } from "next/server";
import { authReq } from "@/lib/server/guard";
import { getProject, hydrate, trashProject, restoreProject } from "@/lib/server/store";

type Ctx = { params: Promise<{ id: string; pid: string }> };
async function target(req: Request, id: string, pid: string) {
  const { project: w, blocked } = await authReq(id, req);
  if (blocked) return { err: NextResponse.json({ error: "too many failed attempts, wait a minute" }, { status: 429 }) };
  if (!w || w.kind !== "workspace") return { err: NextResponse.json({ error: "missing or invalid workspace key" }, { status: 401 }) };
  await hydrate(pid);
  const t = getProject(pid);
  if (!t || t.ws !== id) return { err: NextResponse.json({ error: "project not found in this workspace" }, { status: 404 }) };
  return { t };
}
/** Soft delete: the project goes to the workspace trash. */
export async function DELETE(req: Request, { params }: Ctx) {
  const { id, pid } = await params;
  const r = await target(req, id, pid); if (r.err) return r.err;
  trashProject(pid);
  return NextResponse.json({ trashed: true, note: "Restore with POST .../restore" });
}
/** POST .../projects/{pid} with {"restore": true} brings a trashed project back. */
export async function POST(req: Request, { params }: Ctx) {
  const { id, pid } = await params;
  const r = await target(req, id, pid); if (r.err) return r.err;
  restoreProject(pid);
  return NextResponse.json({ restored: true });
}
