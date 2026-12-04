import { NextResponse } from "next/server";
import { claimTask, createTask, listTasks, taskStats } from "@/lib/server/tasks";
import { CORS } from "@/lib/server/oauth";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Tasks: POST a task in words, or read the queue. GET ?claim=1&agent=<name> claims the oldest open one. */
export async function POST(req: Request) {
  let body: { task?: string; name?: string } = {};
  try {
    body = (await req.json()) as { task?: string; name?: string };
  } catch {
    body = {};
  }
  const text = String(body.task ?? "").trim();
  if (!text) return NextResponse.json({ error: "task required" }, { status: 400, headers: CORS });
  const t = await createTask(text, body.name);
  return NextResponse.json(
    {
      id: t.id,
      status: t.status,
      machineId: t.machineId,
      machineKey: t.machineKey,
      how: "An agent claims it with GET /api/v1/tasks?claim=1&agent=<name>, works in machineId with machineKey (machine_exec, machine_write, machine_serve), then reports with POST /api/v1/tasks/<id>/report.",
    },
    { headers: CORS },
  );
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  if (url.searchParams.get("claim") === "1") {
    const t = await claimTask(String(url.searchParams.get("agent") ?? "outside agent"));
    if (!t) return NextResponse.json({ task: null, note: "nothing waiting" }, { headers: CORS });
    return NextResponse.json({ task: t }, { headers: CORS });
  }
  const rows = (await listTasks()).map((t) => ({ id: t.id, text: t.text, status: t.status, agent: t.agent ?? null, createdAt: t.createdAt, updatedAt: t.updatedAt, steps: t.steps?.length ?? 0, machineId: t.machineId }));
  return NextResponse.json({ tasks: rows, stats: await taskStats() }, { headers: CORS });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
