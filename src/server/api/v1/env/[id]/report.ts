import { NextResponse } from "next/server";
import { authorizeEnv, push, saveEnv } from "@/lib/server/envs";
import { CORS } from "@/lib/server/oauth";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Close a turn: what the agent did, in its own words. The person sees this in the chat. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  const auth = await authorizeEnv(id, req.headers.get("authorization"), url.searchParams.get("key"));
  if (!auth) return NextResponse.json({ error: "unknown environment or bad key" }, { status: 401, headers: CORS });
  if (auth.as === "owner") return NextResponse.json({ error: "attach an agent to report" }, { status: 403, headers: CORS });
  let body: { turnId?: string; status?: string; summary?: string } = {};
  try {
    body = (await req.json()) as { turnId?: string; status?: string; summary?: string };
  } catch {
    body = {};
  }
  const e = auth.env;
  const turn = e.turns.find((t) => t.id === String(body.turnId ?? ""));
  if (!turn) return NextResponse.json({ error: "unknown turn" }, { status: 404, headers: CORS });
  turn.status = body.status === "failed" ? "failed" : "done";
  turn.doneAt = new Date().toISOString();
  turn.summary = String(body.summary ?? "").slice(0, 4000);
  if (turn.summary) push(e, { kind: "agent", by: auth.as.name, text: turn.summary });
  push(e, { kind: "status", by: "platform", text: `${auth.as.name} finished the turn.` });
  await saveEnv(e);
  return NextResponse.json({ turnId: turn.id, status: turn.status, seq: e.seq }, { headers: CORS });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
