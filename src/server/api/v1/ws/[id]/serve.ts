import { NextResponse } from "next/server";
import { authorizeMachine, hydrateMachine, serve } from "@/lib/server/machine";
import { CORS } from "@/lib/server/oauth";

export const runtime = "nodejs";
export const maxDuration = 120;

/** Start the workspace's own server and return its public URL. POST {port?, cmd?}. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  await hydrateMachine(id);
  const m = authorizeMachine(id, req.headers.get("authorization"), url.searchParams.get("key"));
  if (!m) return NextResponse.json({ error: "unknown machine or bad key" }, { status: 401, headers: CORS });
  let body: { port?: number; cmd?: string } = {};
  try {
    body = (await req.json()) as { port?: number; cmd?: string };
  } catch {
    body = {};
  }
  const port = Number(body.port ?? 3000);
  if (!Number.isFinite(port) || port < 1 || port > 65535) return NextResponse.json({ error: "bad port" }, { status: 400, headers: CORS });
  try {
    const r = await serve(m, port, body.cmd);
    return NextResponse.json(r, { headers: CORS });
  } catch (e) {
    return NextResponse.json({ error: `machine error: ${(e as Error).message}` }, { status: 502, headers: CORS });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
