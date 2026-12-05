import { NextResponse } from "next/server";
import { authReq } from "@/lib/server/guard";
import { listMembers, getProject, hydrate } from "@/lib/server/store";
import { countNodes } from "@/lib/ast/ops";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project: w, blocked } = await authReq(id, req);
  if (blocked) return NextResponse.json({ error: "too many failed attempts, wait a minute" }, { status: 429 });
  if (!w || w.kind !== "workspace") return NextResponse.json({ error: "missing or invalid workspace key" }, { status: 401 });
  const rows = [];
  for (const m of await listMembers(id)) { await hydrate(m); const t = getProject(m); if (t && t.ws === id && t.trashedAt) rows.push({ id: t.id, name: t.name, deletedAt: t.trashedAt, nodes: countNodes(t.ast) }); }
  return NextResponse.json({ trash: rows });
}
