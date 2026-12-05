import { hydrate, getProject } from "@/lib/server/store";
import { renderHtml } from "@/lib/render-html";
import { screenLabels, previewBar } from "@/lib/share";

/**
 * Read-only share link for a project an agent built: /s/<projectId>?t=<share token>[&screen=<view>].
 * No key, no sign-in, no cookie: the token is the only credential and it can only read.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  const t = url.searchParams.get("t") ?? "";
  await hydrate(id);
  const p = getProject(id);
  const html = (body: string, status: number) =>
    new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer", "x-robots-tag": "noindex" } });
  if (!p || p.trashedAt) return html(`<!doctype html><meta charset="utf-8"><title>Not found</title><body style="font:15px Inter,system-ui,sans-serif;background:var(--bg-canvas);color:var(--text-primary);padding:64px"><h1 style="font-size:20px;margin:0 0 8px">This project is not available</h1><p style="color:var(--text-secondary);margin:0">The link may be wrong, or the project was deleted.</p></body>`, 404);
  if (!p.share || t !== p.share) return html(`<!doctype html><meta charset="utf-8"><title>Link not valid</title><body style="font:15px Inter,system-ui,sans-serif;background:var(--bg-canvas);color:var(--text-primary);padding:64px"><h1 style="font-size:20px;margin:0 0 8px">This link is not valid</h1><p style="color:var(--text-secondary);margin:0">Ask whoever sent it for the project's share link.</p></body>`, 404);
  const items = screenLabels(p.ast);
  const screens = items.map((i) => i.view);
  const screen = url.searchParams.get("screen") ?? undefined;
  const active = screen && screens.includes(screen) ? screen : screens[0] ?? "";
  const body = renderHtml(p.ast, p.name, screen, (view) => `/s/${p.id}?t=${p.share}&screen=${encodeURIComponent(view)}`);
  const pageBg = String((p.ast.style as Record<string, unknown> | undefined)?.background ?? "var(--text-primary)");
  const withBar = body.replace("</body>", `${previewBar(p.id, p.share, items, active, pageBg)}</body>`);
  return html(withBar, 200);
}
