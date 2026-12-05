import { readJson, authReq } from "@/lib/server/guard";
import { NextResponse } from "next/server";
import { runOp } from "@/lib/server/api";

/** POST {op, ...args}: run any editor action (add_block, use_template, move_node, swap_nodes, duplicate_node, reorder_node, recolor, replace_text, list_*). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project: p, blocked } = await authReq(id, req);
  if (blocked) return NextResponse.json({ error: "too many failed attempts, wait a minute" }, { status: 429 });
  if (!p) return NextResponse.json({ error: "missing or invalid API key" }, { status: 401 });
  const body = (await readJson<Record<string, unknown>>(req)) ?? {};
  const r = await runOp(p, String(body.op ?? ""), body);
  return r.ok ? NextResponse.json(r.data) : NextResponse.json({ error: r.error }, { status: r.status });
}
