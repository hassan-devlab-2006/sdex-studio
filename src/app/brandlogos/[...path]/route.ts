import { serveOptionalAsset } from "@/lib/server/optionalAssets";

export const dynamic = "force-dynamic";
export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return serveOptionalAsset("brandlogos", (await ctx.params).path);
}
