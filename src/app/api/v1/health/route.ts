import { FORGE_BUILD } from "@/lib/build";

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ ok: true, build: FORGE_BUILD, service: "forge" });
}
