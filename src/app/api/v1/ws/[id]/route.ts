import { NextResponse } from "next/server";
import { authorizeMachine, getMachine, hydrateMachine, previewFor } from "@/lib/server/machine";
import { CORS } from "@/lib/server/oauth";

export const runtime = "nodejs";
export const maxDuration = 60;

/** One machine: its record, its transcript, and its live preview URL. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  await hydrateMachine(id);
  const m = authorizeMachine(id, req.headers.get("authorization"), url.searchParams.get("key"));
  if (!m) return NextResponse.json({ error: "unknown machine or bad key" }, { status: 401, headers: CORS });
  const preview = url.searchParams.get("preview") === "1" ? await previewFor(m) : { url: m.previewUrl ?? null };
  return NextResponse.json(
    {
      id: m.id,
      name: m.name,
      createdAt: m.createdAt,
      updatedAt: m.updatedAt,
      dir: m.dir,
      previewUrl: preview.url,
      steps: m.steps.slice(-120),
    },
    { headers: CORS },
  );
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
