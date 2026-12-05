import { origin, CORS } from "@/lib/server/oauth";
export async function GET(req: Request) {
  const o = origin(req);
  return Response.json({ resource: `${o}/api/mcp`, authorization_servers: [o], bearer_methods_supported: ["header"], resource_name: "SDEX Studio" }, { headers: CORS });
}
export async function OPTIONS() { return new Response(null, { status: 204, headers: CORS }); }
