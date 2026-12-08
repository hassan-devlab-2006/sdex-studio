import fs from "node:fs";
import { NextResponse } from "next/server";
import { packTemplateFile, readTemplateIndex } from "@/lib/server/assetPacks";

export const dynamic = "force-dynamic";

/** List templates or read one AST from the independently installed templates pack. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const headers = { "Cache-Control": "no-store" };
  const index = readTemplateIndex();
  if (!index) return NextResponse.json({ installed: false, templates: [] }, { headers });
  const id = url.searchParams.get("id");
  if (id) {
    const file = packTemplateFile(id);
    if (!file) return NextResponse.json({ error: "no such template in the templates pack" }, { status: 404, headers });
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
      templates: index.templates.map((template) => ({
        id: template.id, name: template.name, category: template.category,
        categoryLabel: template.categoryLabel, archetype: template.archetype,
      })),
    },
    { headers },
  );
}
