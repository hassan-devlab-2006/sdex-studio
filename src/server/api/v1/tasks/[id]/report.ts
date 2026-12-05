import { NextResponse } from "next/server";
import { getTask, ownedBy, sameKey, saveTask, type TaskStep } from "@/lib/server/tasks";
import { clientFingerprint } from "@/lib/server/guard";
import { getMachine, hydrateMachine } from "@/lib/server/machine";
import { CORS } from "@/lib/server/oauth";

export const runtime = "nodejs";
export const maxDuration = 60;

/** An agent reports what it did: status, a summary, and the steps it ran (real commands, real exit codes). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTask(id);
  if (!t) return NextResponse.json({ error: "unknown task" }, { status: 404, headers: CORS });
  // Only the client that posted the task, or the client holding its machine key, may close it.
  const bearer = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!ownedBy(t, clientFingerprint(req)) && !sameKey(bearer, t.machineKey)) {
    return NextResponse.json({ error: "this task belongs to another client: report with the task's machine key" }, { status: 403, headers: CORS });
  }
  let body: { status?: string; summary?: string; steps?: TaskStep[] } = {};
  try {
    body = (await req.json()) as { status?: string; summary?: string; steps?: TaskStep[] };
  } catch {
    body = {};
  }
  const status = String(body.status ?? "done");
  if (!["done", "failed", "claimed"].includes(status)) return NextResponse.json({ error: "status must be done, failed or claimed" }, { status: 400, headers: CORS });
  t.status = status as "done" | "failed" | "claimed";
  t.summary = String(body.summary ?? "").slice(0, 4000) || t.summary;
  if (Array.isArray(body.steps)) t.steps = body.steps.slice(-200);
  else {
    await hydrateMachine(t.machineId);
    const m = getMachine(t.machineId);
    if (m) t.steps = m.steps.slice(-200) as TaskStep[];
  }
  await hydrateMachine(t.machineId);
  t.previewUrl = getMachine(t.machineId)?.previewUrl ?? t.previewUrl;
  await saveTask(t);
  return NextResponse.json({ id: t.id, status: t.status, steps: t.steps?.length ?? 0, previewUrl: t.previewUrl ?? null }, { headers: CORS });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
