import { NextResponse } from "next/server";

import { readJson, authReq, createBlocked, clientFingerprint } from "@/lib/server/guard";
import { listMembers, createProject, addMember, getProject, hydrate, newId } from "@/lib/server/store";
import { sanitizeNode, validateNode } from "@/lib/ast/validate";
import { countNodes } from "@/lib/ast/ops";
import { createError } from "@/app/api/v1/projects/route";

type Ctx = { params: Promise<{ id: string }> };
async function ws(req: Request, id: string) {
  const { project: w, blocked } = await authReq(id, req);
  if (blocked) return { err: NextResponse.json({ error: "too many failed attempts, wait a minute" }, { status: 429 }) };
  if (!w || w.kind !== "workspace") return { err: NextResponse.json({ error: "missing or invalid workspace key" }, { status: 401 }) };
  return { w };
}
export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  const r = await ws(req, id); if (r.err) return r.err;
  const rows = [];
  for (const m of await listMembers(id)) { await hydrate(m); const t = getProject(m); if (t && t.ws === id && !t.trashedAt) rows.push({ id: t.id, name: t.name, rev: t.rev, nodes: countNodes(t.ast), updatedAt: t.updatedAt }); }
  return NextResponse.json({ projects: rows });
}
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  const r = await ws(req, id); if (r.err) return r.err;
  if (createBlocked(req)) return NextResponse.json({ error: "too many projects created, try later" }, { status: 429, headers: { "retry-after": "600" } });
  const body = (await readJson<any>(req)) as { name?: string; ast?: unknown } | null;
  const raw = body?.ast ?? { id: "root", type: "Page", name: "Blank page", props: {}, style: { width: "100%", minHeight: "100%", background: "var(--bg-canvas)", color: "var(--text-primary)" }, children: [] };
  const issues = validateNode(raw);
  if (issues.length) return NextResponse.json({ error: `invalid ast: ${issues[0].path} ${issues[0].problem}` }, { status: 422 });
  const safe = sanitizeNode(raw as never);
  if (!safe) return NextResponse.json({ error: "ast rejected" }, { status: 422 });
  let project;
  try {
    ({ project } = await createProject(newId("p"), String(body?.name ?? "New project").slice(0, 80), safe, clientFingerprint(req)));
  } catch (e) {
    return createError(e);
  }
  addMember(id, project.id);
  return NextResponse.json({ id: project.id, rev: project.rev }, { status: 201 });
}
