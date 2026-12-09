import { authReq } from "@/lib/server/guard";
import { NextResponse } from "next/server";
import { exportFiles } from "@/lib/server/api";
import fs from "fs";
import path from "path";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project: p, blocked } = await authReq(id, req);
  if (blocked) return NextResponse.json({ error: "too many failed attempts, wait a minute" }, { status: 429 });
  if (!p) return NextResponse.json({ error: "missing or invalid API key" }, { status: 401 });
  const all = exportFiles(p);
  const q = new URL(req.url).searchParams;
  // ?compact=1 lists paths and sizes only; ?file=app/page.tsx returns one file; ?assets=0 skips the base64 images.
  if (q.get("compact")) return NextResponse.json({ files: all.map((f) => ({ path: f.path, bytes: f.content.length })), note: "fetch one with ?file=<path>, or all with no params" });
  if (q.get("file")) { const f = all.find((x) => x.path === q.get("file")); return f ? NextResponse.json(f) : NextResponse.json({ error: "no such file" }, { status: 404 }); }
  const files = all;
  if (q.get("assets") === "0") return NextResponse.json({ files });
  // Images the code points at (Twemoji, mascots), base64 so the caller can write them to public/.
  const refs = new Set<string>();
  for (const f of files) for (const m of JSON.stringify(f).matchAll(/\/(?:emoji|mascots|brandlogos|brandimg)\/[\w./-]+\.(?:svg|png|jpe?g|webp|gif)/g)) refs.add(m[0]);
  const assets = [...refs].flatMap((r) => {
    try {
      // Resolve inside public/ only: a crafted src in a project tree must never read another path
      // (the store, .env, source) and hand it back base64-encoded.
      const root = path.join(process.cwd(), "public");
      const full = path.resolve(root, `.${r}`);
      if (!full.startsWith(root + path.sep)) return [];
      return [{ path: `public${r}`, encoding: "base64", content: fs.readFileSync(full).toString("base64") }];
    } catch { return []; }
  });
  return NextResponse.json({ files, assets });
}
