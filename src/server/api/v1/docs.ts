import { AGENT_DOCS } from "@/lib/agentDocs";
export function GET() { return new Response(AGENT_DOCS, { headers: { "content-type": "text/markdown; charset=utf-8" } }); }
