import { NextResponse } from "next/server";
import { authorizeMachine, exec, hydrateMachine } from "@/lib/server/machine";
import { CORS } from "@/lib/server/oauth";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Run one real shell command in the machine. POST {cmd, cwd?} → {exitCode, stdout, stderr, ms}. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  await hydrateMachine(id);
  const m = authorizeMachine(id, req.headers.get("authorization"), url.searchParams.get("key"));
  if (!m) return NextResponse.json({ error: "unknown machine or bad key" }, { status: 401, headers: CORS });
  let body: { cmd?: string; cwd?: string } = {};
  try {
    body = (await req.json()) as { cmd?: string; cwd?: string };
  } catch {
    body = {};
  }
  const cmd = String(body.cmd ?? "").trim();
  if (!cmd) return NextResponse.json({ error: "cmd required" }, { status: 400, headers: CORS });
  if (cmd.length > 4000) return NextResponse.json({ error: "cmd too long" }, { status: 400, headers: CORS });
  try {
    const r = await exec(m, cmd, { cwd: body.cwd });
    return NextResponse.json({ ...r, cwd: body.cwd ?? m.dir }, { headers: CORS });
  } catch (e) {
    return NextResponse.json({ error: `machine error: ${(e as Error).message}` }, { status: 502, headers: CORS });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
