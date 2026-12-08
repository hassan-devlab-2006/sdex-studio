import { installedDanceCatalog } from "@/lib/server/assetPacks";

export const dynamic = "force-dynamic";
export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  if (path.length !== 1 || path[0] !== "index.json") return new Response("not found", { status: 404 });
  const catalog = installedDanceCatalog();
  if (!catalog) return new Response("not installed", { status: 404, headers: { "Cache-Control": "no-store" } });
  return Response.json(catalog, { headers: { "Cache-Control": "no-store" } });
}
