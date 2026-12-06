import { readJson, authReq } from "@/lib/server/guard";
import { NextResponse } from "next/server";
import { applyPlatform } from "@/lib/server/api";
import { composeFromParts, setPartsBase } from "@/lib/ast/compose-parts";

/** One call: replace the project with a complete multi-screen platform (home, pricing, sign in, sign up, dashboard, projects, settings). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project: p, blocked } = await authReq(id, req);
  if (blocked) return NextResponse.json({ error: "too many failed attempts, wait a minute" }, { status: 429 });
  if (!p) return NextResponse.json({ error: "missing or invalid API key" }, { status: 401 });
  const body = await readJson<unknown>(req);
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const prepared = await (async () => {
    setPartsBase(new URL(req.url).origin);
    return composeFromParts({
    name: typeof b.name === "string" ? b.name : p.name,
    description: typeof b.description === "string" ? b.description : undefined,
    industry: typeof b.industry === "string" ? b.industry : undefined,
    archetype: typeof b.archetype === "string" ? b.archetype : undefined,
    });
  })();
  const r = applyPlatform(p, body, prepared);
  return r.ok ? NextResponse.json(r.data, { status: 201 }) : NextResponse.json({ error: r.error }, { status: r.status });
}
