import { authReq } from "@/lib/server/guard";
import { NextResponse } from "next/server";
import { readActivity } from "@/lib/server/activity";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project: p, blocked } = await authReq(id, req);
  if (blocked) return NextResponse.json({ error: "too many failed attempts, wait a minute" }, { status: 429 });
  if (!p) return NextResponse.json({ error: "missing or invalid API key" }, { status: 401 });
  return NextResponse.json({ rev: p.rev, ...readActivity(id) });
}
