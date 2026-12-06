import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { packImageFile } from "@/lib/server/pack";

export const dynamic = "force-dynamic";

const MIME: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", avif: "image/avif", svg: "image/svg+xml" };

/**
 * Template photos, from wherever this copy of the app keeps them.
 *
 * The desktop app does not carry the image library: it downloads the pack on demand, and this serves
 * what was unpacked. A checkout with the library in public/ is served by Next's own static handler
 * before this route is reached, so the two never disagree; this is the path that answers when the
 * library is not shipped, which is the packaged app and a fresh clone.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await ctx.params;
  const rel = parts.join("/");
  if (!rel || rel.includes("..")) return new Response("not found", { status: 404 });
  let file = packImageFile(`/brandimg/${rel}`);
  if (!file) {
    const local = path.join(process.cwd(), "public", "brandimg", ...parts);
    if (fs.existsSync(local)) file = local;
  }
  if (!file) return new Response("not found", { status: 404 });
  const ext = (rel.split(".").pop() ?? "").toLowerCase();
  const body = Readable.toWeb(fs.createReadStream(file)) as ReadableStream;
  return new Response(body, {
    headers: {
      "content-type": MIME[ext] ?? "application/octet-stream",
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'",
    },
  });
}
