import { NextResponse } from "next/server";
import { MAX_BODY, readJson } from "@/lib/server/guard";
import { ProjectPreviewError, startProjectPreview, stopProjectPreview } from "@/lib/server/projectPreview";

export const runtime = "nodejs";
export const maxDuration = 300;

type PreviewRequest = { action?: "start" | "stop"; files?: unknown; linkBridge?: unknown };

function sameOriginRequest(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || req.headers.get("host") || new URL(req.url).host;
  const forwardedProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const protocol = forwardedProto || new URL(req.url).protocol.replace(/:$/, "");
  return origin === `${protocol}://${host}`;
}

/**
 * Run the exact source files currently shown in the Code panel. The browser sends only a
 * same-origin request; the preview receives a random per-tab capability and is time-limited.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!sameOriginRequest(req)) return NextResponse.json({ error: "Preview requests must come from this editor." }, { status: 403 });
  const contentLength = Number(req.headers.get("content-length") ?? "");
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY) {
    return NextResponse.json({ error: "The source project is too large for a live preview." }, { status: 413 });
  }
  const body = await readJson<PreviewRequest>(req);
  if (!body || (body.action !== "start" && body.action !== "stop")) {
    return NextResponse.json({ error: "A valid preview action is required." }, { status: 400 });
  }
  try {
    if (body.action === "stop") return NextResponse.json(await stopProjectPreview(id), { headers: { "cache-control": "no-store" } });
    if (!Array.isArray(body.files)) return NextResponse.json({ error: "The source file list is required." }, { status: 400 });
    const result = await startProjectPreview(id, body.files, req, { bridge: body.linkBridge === true });
    return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    if (error instanceof ProjectPreviewError) {
      return NextResponse.json({ error: error.message, ...(error.logs ? { logs: error.logs } : {}) }, { status: error.status });
    }
    return NextResponse.json({ error: "The temporary source preview could not be started. Check the project dependencies and try again." }, { status: 502 });
  }
}
