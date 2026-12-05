import { NextResponse } from "next/server";
import { authorizeEnv, push, saveEnv } from "@/lib/server/envs";
import { runEnvOp } from "@/lib/server/envOps";
import { CORS } from "@/lib/server/oauth";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * An attached agent's hands. Every op runs for real in the environment and writes its own line
 * into the shared transcript, so the person watching sees the work as it happens.
 * POST {op: exec|write|read|list|serve|say, ...}
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  const auth = await authorizeEnv(id, req.headers.get("authorization"), url.searchParams.get("key"));
  if (!auth) return NextResponse.json({ error: "unknown environment or bad key" }, { status: 401, headers: CORS });
  const who = auth.as === "owner" ? "you" : auth.as.name;
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }
  try {
    const data = await runEnvOp(auth.env, who, body);
    return NextResponse.json(data as Record<string, unknown>, { headers: CORS });
  } catch (err) {
    const msg = (err as Error).message;
    push(auth.env, { kind: "error", by: who, text: msg });
    await saveEnv(auth.env);
    const status = msg === "unknown op" || msg.endsWith("required") || msg === "cmd too long" ? 400 : 502;
    return NextResponse.json({ error: msg.startsWith("environment") ? msg : `environment error: ${msg}` }, { status, headers: CORS });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
