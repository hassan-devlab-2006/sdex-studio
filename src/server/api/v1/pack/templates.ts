import fs from "node:fs";
import { NextResponse } from "next/server";
import { packTemplateFile, readIndex } from "@/lib/server/pack";

export const dynamic = "force-dynamic";

/**
 * The catalogue, as the pack carries it.
 *
 * The tabs read this: the list comes from the index the pack wrote, so the moment the install finishes
 * every template is listed, with no extraction behind it. One template's AST comes back from ?id=, read
 * out of the zip on the way past, which is what dropping one onto the canvas needs.
 *
 * With no pack installed the answer is an empty list and the page keeps whatever it was already showing.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const headers = { "Cache-Control": "no-store" };
  const index = readIndex();
  if (!index) return NextResponse.json({ installed: false, templates: [] }, { headers });
  const id = url.searchParams.get("id");
  if (id) {
    const file = packTemplateFile(id);
    if (!file) return NextResponse.json({ error: "no such template in the pack" }, { status: 404, headers });
    try {
      const body = JSON.parse(fs.readFileSync(file, "utf8")) as { ast?: unknown };
      return NextResponse.json({ installed: true, id, ast: body.ast ?? null }, { headers });
    } catch {
      return NextResponse.json({ error: "that template did not parse" }, { status: 500, headers });
    }
  }
  return NextResponse.json(
    {
      installed: true,
      templates: index.templates.map((t) => ({ id: t.id, name: t.name, category: t.category, categoryLabel: t.categoryLabel, archetype: t.archetype })),
    },
    { headers },
  );
}
