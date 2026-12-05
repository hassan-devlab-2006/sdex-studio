import { readJson, authReq } from "@/lib/server/guard";
import { NextResponse } from "next/server";
import { applyPlatform } from "@/lib/server/api";

/** One call: replace the project with a complete multi-screen platform (home, pricing, sign in, sign up, dashboard, projects, settings). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project: p, blocked } = await authReq(id, req);
  if (blocked) return NextResponse.json({ error: "too many failed attempts, wait a minute" }, { status: 429 });
  if (!p) return NextResponse.json({ error: "missing or invalid API key" }, { status: 401 });
  const body = await readJson<unknown>(req);
  const r = applyPlatform(p, body);
  return r.ok ? NextResponse.json(r.data, { status: 201 }) : NextResponse.json({ error: r.error }, { status: r.status });
}
