import { NextResponse } from "next/server";
import { createEnv, envStats, getEnv } from "@/lib/server/envs";
import { CORS } from "@/lib/server/oauth";
import { sandboxCreateBlocked } from "@/lib/server/guard";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Environments. POST {name} → a real workspace, one transcript, its owner key. */
export async function POST(req: Request) {
  let body: { name?: string } = {};
  try {
    body = (await req.json()) as { name?: string };
  } catch {
    body = {};
  }
  if (sandboxCreateBlocked(req)) return NextResponse.json({ error: "too many environments created, try later" }, { status: 429, headers: CORS });
  let created;
  try { created = await createEnv(String(body.name ?? "")); } catch { return NextResponse.json({ error: "workspace store full, try again later" }, { status: 503, headers: CORS }); }
  const { env, key } = created;
  return NextResponse.json(
    {
      id: env.id,
      key,
      name: env.name,
      machineId: env.machineId,
      createdAt: env.createdAt,
      how: "The owner key reads the transcript and posts messages. Agents attach with POST /api/v1/env/<id>/attach {name} and get their own token.",
    },
    { headers: CORS },
  );
}

export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 30);
  const rows = [];
  for (const id of ids) {
    const e = await getEnv(id);
    if (e) rows.push({ id: e.id, name: e.name, updatedAt: e.updatedAt, agents: e.agents.length, stats: envStats(e) });
  }
  return NextResponse.json({ environments: rows }, { headers: CORS });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
