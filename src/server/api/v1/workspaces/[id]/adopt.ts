import { NextResponse } from "next/server";
import { readJson, authReq } from "@/lib/server/guard";
import { addMember, getProject, hydrate, authorize } from "@/lib/server/store";

/** Move an existing standalone project into this workspace. Needs BOTH keys: the workspace key and the project's own key. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project: w, blocked } = await authReq(id, req);
  if (blocked) return NextResponse.json({ error: "too many failed attempts, wait a minute" }, { status: 429 });
  if (!w || w.kind !== "workspace") return NextResponse.json({ error: "missing or invalid workspace key" }, { status: 401 });
  const body = (await readJson<any>(req)) as { projectId?: string; projectKey?: string } | null;
  const pid = String(body?.projectId ?? "");
  await hydrate(pid);
  const p = getProject(pid);
  if (!p || p.ws || !authorize(pid, `Bearer ${String(body?.projectKey ?? "")}`)) return NextResponse.json({ error: "project not found, already in a workspace, or key invalid" }, { status: 404 });
  return addMember(id, pid) ? NextResponse.json({ adopted: pid }) : NextResponse.json({ error: "could not adopt" }, { status: 409 });
}
