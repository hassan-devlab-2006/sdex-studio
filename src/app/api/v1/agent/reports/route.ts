import { NextResponse } from "next/server";
import { validSessionId } from "@/lib/server/sessions";
import { appendReport, listReports, type AgentReport } from "@/lib/server/reports";

/**
 * The agent's own complaints. The pane posts one whenever the model calls report_problem, and
 * reads them back so the list is visible in the product rather than only in a log file.
 */

export async function GET(req: Request) {
  const session = new URL(req.url).searchParams.get("session") ?? "";
  if (!validSessionId(session)) return NextResponse.json({ error: "bad session" }, { status: 400 });
  return NextResponse.json({ reports: await listReports(session) });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { session?: unknown; tool?: unknown; tried?: unknown; failed?: unknown; need?: unknown } | null;
  const session = typeof body?.session === "string" ? body.session : "";
  if (!validSessionId(session)) return NextResponse.json({ error: "bad session" }, { status: 400 });

  const text = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value.trim().slice(0, 1200) : fallback);
  const report: AgentReport = {
    id: `rep_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    at: new Date().toISOString(),
    session,
    ...(typeof body?.tool === "string" && body.tool.trim() ? { tool: body.tool.trim().slice(0, 80) } : {}),
    tried: text(body?.tried, "not said"),
    failed: text(body?.failed, "not said"),
    need: text(body?.need, "not said"),
  };
  const reports = await appendReport(report);
  return NextResponse.json({ report, reports });
}
