import { NextResponse } from "next/server";
import { createMachineRecord, getMachine, hydrateMachine } from "@/lib/server/machine";
import { CORS } from "@/lib/server/oauth";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Agent machines, keyed like projects.
 * POST {name} → {id, key, ...}: a real workspace with a real sandbox behind it.
 * GET ?ids=a,b → those records (only the ones the caller can name; keys are never returned).
 */
export async function POST(req: Request) {
  let body: { name?: string } = {};
  try {
    body = (await req.json()) as { name?: string };
  } catch {
    body = {};
  }
  const { machine, key } = createMachineRecord(String(body.name ?? ""));
  return NextResponse.json(
    {
      id: machine.id,
      key,
      name: machine.name,
      createdAt: machine.createdAt,
      how: "Send Authorization: Bearer <key> (or ?key=<key>) on every call to this machine. Store the key now: it is shown once.",
    },
    { headers: CORS },
  );
}

export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 40);
  const rows = [];
  for (const id of ids) {
    await hydrateMachine(id);
    const m = getMachine(id);
    if (m) rows.push({ id: m.id, name: m.name, createdAt: m.createdAt, updatedAt: m.updatedAt, steps: m.steps.length, previewUrl: m.previewUrl ?? null });
  }
  return NextResponse.json({ machines: rows }, { headers: CORS });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
