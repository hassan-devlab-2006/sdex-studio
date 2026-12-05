import { NextResponse } from "next/server";
import { authorizeMachine, hydrateMachine, listFiles, readFile, writeFiles } from "@/lib/server/machine";
import { CORS } from "@/lib/server/oauth";

export const runtime = "nodejs";
export const maxDuration = 120;

/** Files in the machine: GET ?path=<file> reads, GET ?list=<dir> lists, PUT {files:[{path,content}]} writes. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  await hydrateMachine(id);
  const m = authorizeMachine(id, req.headers.get("authorization"), url.searchParams.get("key"));
  if (!m) return NextResponse.json({ error: "unknown machine or bad key" }, { status: 401, headers: CORS });
  const list = url.searchParams.get("list");
  const file = url.searchParams.get("path");
  try {
    if (list !== null) return NextResponse.json(await listFiles(m, list || "."), { headers: CORS });
    if (!file) return NextResponse.json({ error: "path or list required" }, { status: 400, headers: CORS });
    return NextResponse.json(await readFile(m, file), { headers: CORS });
  } catch (e) {
    return NextResponse.json({ error: `machine error: ${(e as Error).message}` }, { status: 502, headers: CORS });
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  await hydrateMachine(id);
  const m = authorizeMachine(id, req.headers.get("authorization"), url.searchParams.get("key"));
  if (!m) return NextResponse.json({ error: "unknown machine or bad key" }, { status: 401, headers: CORS });
  let body: { files?: { path: string; content: string }[] } = {};
  try {
    body = (await req.json()) as { files?: { path: string; content: string }[] };
  } catch {
    body = {};
  }
  const files = (body.files ?? []).filter((f) => f && typeof f.path === "string").slice(0, 60);
  if (!files.length) return NextResponse.json({ error: "files required" }, { status: 400, headers: CORS });
  try {
    return NextResponse.json(await writeFiles(m, files), { headers: CORS });
  } catch (e) {
    return NextResponse.json({ error: `machine error: ${(e as Error).message}` }, { status: 502, headers: CORS });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
