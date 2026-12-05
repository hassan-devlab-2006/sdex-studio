import { NextResponse } from "next/server";
import { authorizeEnv, envStats } from "@/lib/server/envs";
import { CORS } from "@/lib/server/oauth";

export const runtime = "nodejs";
export const maxDuration = 60;

/** The whole room: transcript after ?after=<seq>, turns, agents, and counts read from the record. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  const auth = await authorizeEnv(id, req.headers.get("authorization"), url.searchParams.get("key"));
  if (!auth) return NextResponse.json({ error: "unknown environment or bad key" }, { status: 401, headers: CORS });
  const e = auth.env;
  const after = Number(url.searchParams.get("after") ?? 0) || 0;
  return NextResponse.json(
    {
      id: e.id,
      name: e.name,
      machineId: e.machineId,
      createdAt: e.createdAt,
      seq: e.seq,
      events: e.events.filter((x) => x.seq > after),
      turns: e.turns.slice(-40).map((t) => ({ id: t.id, text: t.text, status: t.status, agent: t.agent ?? null, createdAt: t.createdAt, doneAt: t.doneAt ?? null, summary: t.summary ?? null })),
      agents: e.agents.map((a) => ({ id: a.id, name: a.name, attachedAt: a.attachedAt, lastSeenAt: a.lastSeenAt, turns: a.turns })),
      stats: envStats(e),
      projectUrl: e.projectUrl ?? null,
      you: auth.as === "owner" ? "owner" : auth.as.name,
    },
    { headers: CORS },
  );
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
