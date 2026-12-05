import { get } from "@/lib/server/storage";

const MIME: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp", gif: "image/gif" };
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = /^[A-Za-z0-9_-]{10,40}\.(png|jpg|webp|gif)$/.exec(id);
  if (!m) return new Response("not found", { status: 404 });
  try {
    const r = await get(`uploads/${id}`, { access: "private" });
    if (!r || r.statusCode !== 200) return new Response("not found", { status: 404 });
    return new Response(r.stream, { headers: { "content-type": MIME[m[1]], "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'" } });
  } catch { return new Response("not found", { status: 404 }); }
}
