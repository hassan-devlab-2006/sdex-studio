import { NextResponse } from "next/server";
import { authorizeEnv, newTurnId, push, saveEnv, type Turn } from "@/lib/server/envs";
import { CORS } from "@/lib/server/oauth";

export const runtime = "nodejs";
export const maxDuration = 60;

/** The person types. One message, one turn waiting for an agent. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  const auth = await authorizeEnv(id, req.headers.get("authorization"), url.searchParams.get("key"));
  if (!auth) return NextResponse.json({ error: "unknown environment or bad key" }, { status: 401, headers: CORS });
  let body: { text?: string } = {};
  try {
    body = (await req.json()) as { text?: string };
  } catch {
    body = {};
  }
  const text = String(body.text ?? "").trim().slice(0, 4000);
  if (!text) return NextResponse.json({ error: "text required" }, { status: 400, headers: CORS });
  const e = auth.env;
  const turn: Turn = { id: newTurnId(), text, status: "waiting", createdAt: new Date().toISOString() };
  e.turns.push(turn);
  push(e, { kind: "say", by: "you", text });
  push(e, { kind: "status", by: "platform", text: e.agents.length ? "Turn queued. A connected agent will claim it." : "Turn queued. No agent is attached yet, so it waits." });
  await saveEnv(e);
  return NextResponse.json({ turnId: turn.id, status: turn.status, agents: e.agents.length, seq: e.seq }, { headers: CORS });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
