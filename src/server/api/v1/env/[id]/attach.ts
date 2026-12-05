import { NextResponse } from "next/server";
import { attachAgent, authorizeEnv } from "@/lib/server/envs";
import { CORS } from "@/lib/server/oauth";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Mint a token for one agent. The owner does this; the token is shown once. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  const auth = await authorizeEnv(id, req.headers.get("authorization"), url.searchParams.get("key"));
  if (!auth || auth.as !== "owner") return NextResponse.json({ error: "owner key required" }, { status: 401, headers: CORS });
  let body: { name?: string } = {};
  try {
    body = (await req.json()) as { name?: string };
  } catch {
    body = {};
  }
  const { agent, token } = await attachAgent(auth.env, String(body.name ?? "agent"));
  return NextResponse.json(
    {
      agentId: agent.id,
      name: agent.name,
      token,
      envId: auth.env.id,
      how: "Give the token to that agent only. It claims turns with POST /api/v1/env/<id>/turns, works with POST /api/v1/env/<id>/act, and closes with POST /api/v1/env/<id>/report. The token is shown once.",
    },
    { headers: CORS },
  );
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
