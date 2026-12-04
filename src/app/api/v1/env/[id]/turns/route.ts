import { NextResponse } from "next/server";
import { authorizeEnv, claimTurn, saveEnv } from "@/lib/server/envs";
import { CORS } from "@/lib/server/oauth";

export const runtime = "nodejs";
export const maxDuration = 60;

/** An attached agent asks for work. POST {wait?: seconds} → the oldest waiting turn, or null. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  const auth = await authorizeEnv(id, req.headers.get("authorization"), url.searchParams.get("key"));
  if (!auth) return NextResponse.json({ error: "unknown environment or bad key" }, { status: 401, headers: CORS });
  if (auth.as === "owner") return NextResponse.json({ error: "attach an agent to claim turns" }, { status: 403, headers: CORS });
  let body: { wait?: number } = {};
  try {
    body = (await req.json()) as { wait?: number };
  } catch {
    body = {};
  }
  const wait = Math.min(Math.max(Number(body.wait ?? 0) || 0, 0), 50);
  const deadline = Date.now() + wait * 1000;
  for (;;) {
    const turn = await claimTurn(auth.env, auth.as);
    if (turn) {
      return NextResponse.json({ turn: { id: turn.id, text: turn.text, createdAt: turn.createdAt }, machineId: auth.env.machineId, envId: auth.env.id }, { headers: CORS });
    }
    if (Date.now() >= deadline) return NextResponse.json({ turn: null, note: "nothing waiting" }, { headers: CORS });
    await new Promise((r) => setTimeout(r, 1500));
    await saveEnv(auth.env);
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
