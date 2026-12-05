import { readJson, authReq } from "@/lib/server/guard";
import { NextResponse } from "next/server";
import { deleteNode, patchNode } from "@/lib/server/api";

type Ctx = { params: Promise<{ id: string; nodeId: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const { id, nodeId } = await params;
  const { project: p, blocked } = await authReq(id, req);
  if (blocked) return NextResponse.json({ error: "too many failed attempts, wait a minute" }, { status: 429 });
  if (!p) return NextResponse.json({ error: "missing or invalid API key" }, { status: 401 });
  const body = (await readJson<any>(req)) as { name?: string; props?: Record<string, string>; style?: Record<string, string> } | null;
  const r = patchNode(p, nodeId, body ?? {});
  return r.ok ? NextResponse.json(r.data) : NextResponse.json({ error: r.error }, { status: r.status });
}
export async function DELETE(req: Request, { params }: Ctx) {
  const { id, nodeId } = await params;
  const { project: p, blocked } = await authReq(id, req);
  if (blocked) return NextResponse.json({ error: "too many failed attempts, wait a minute" }, { status: 429 });
  if (!p) return NextResponse.json({ error: "missing or invalid API key" }, { status: 401 });
  const r = deleteNode(p, nodeId);
  return r.ok ? NextResponse.json(r.data) : NextResponse.json({ error: r.error }, { status: r.status });
}
