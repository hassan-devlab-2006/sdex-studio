import { readJson, authReq } from "@/lib/server/guard";
import { NextResponse } from "next/server";
import { trashProject, touch } from "@/lib/server/store";
import { replaceAst, view, viewOutline } from "@/lib/server/api";

type Ctx = { params: Promise<{ id: string }> };
const unauthorized = () => NextResponse.json({ error: "missing or invalid API key" }, { status: 401 });

export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  const { project: p, blocked } = await authReq(id, req);
  if (blocked) return NextResponse.json({ error: "too many failed attempts, wait a minute" }, { status: 429 });
  if (!p) return unauthorized();
  touch(id);
  if (new URL(req.url).searchParams.has("outline")) return NextResponse.json(viewOutline(p));
  return NextResponse.json(view(p));
}
export async function PUT(req: Request, { params }: Ctx) {
  const { id } = await params;
  const { project: p, blocked } = await authReq(id, req);
  if (blocked) return NextResponse.json({ error: "too many failed attempts, wait a minute" }, { status: 429 });
  if (!p) return unauthorized();
  const body = (await readJson<any>(req)) as { ast?: unknown } | null;
  const r = replaceAst(p, body?.ast);
  return r.ok ? NextResponse.json(r.data) : NextResponse.json({ error: r.error }, { status: r.status });
}
export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params;
  const { project: p, blocked } = await authReq(id, req);
  if (blocked) return NextResponse.json({ error: "too many failed attempts, wait a minute" }, { status: 429 });
  if (!p) return unauthorized();
  trashProject(id);
  return NextResponse.json({ deleted: true, trashed: true, note: "Soft delete: the project can be restored from the workspace trash." });
}
