import { NextResponse } from "next/server";
import { authorizeMachine, hydrateMachine, machineSandbox, persistMachine } from "@/lib/server/machine";
import { CORS } from "@/lib/server/oauth";

export const runtime = "nodejs";
export const maxDuration = 120;

/** Stop the running sandbox. The workspace keeps its files: the next call resumes it. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  await hydrateMachine(id);
  const m = authorizeMachine(id, req.headers.get("authorization"), url.searchParams.get("key"));
  if (!m) return NextResponse.json({ error: "unknown machine or bad key" }, { status: 401, headers: CORS });
  try {
    const sb = await machineSandbox(m);
    await sb.stop();
    m.steps.push({ t: new Date().toISOString(), kind: "stop", label: "sandbox stopped, files kept" });
    persistMachine(m);
    return NextResponse.json({ stopped: true }, { headers: CORS });
  } catch (e) {
    return NextResponse.json({ error: `machine error: ${(e as Error).message}` }, { status: 502, headers: CORS });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
