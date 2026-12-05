import { NextResponse } from "next/server";
import { readJson, limited } from "@/lib/server/guard";
import { sanitizeNode } from "@/lib/ast/validate";
import { newVersionId, readSession, validSessionId, withVersion, writeSession, type Session, type SessionProject, type SessionUi } from "@/lib/server/sessions";

/**
 * The editor's own work, on the server, without a sign-in.
 *
 * GET  /api/v1/sync?session=<id>   read the record (or `none` when nothing has been saved yet)
 * PUT  /api/v1/sync                create or update it; `version` appends a version to the same record
 *
 * The session id is anonymous. The browser keeps it and a cache; this record is the truth.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function cleanProjects(raw: unknown): SessionProject[] | null {
  if (!Array.isArray(raw) || !raw.length || raw.length > 8) return null;
  const out: SessionProject[] = [];
  for (const p of raw) {
    if (!p || typeof p !== "object") return null;
    const ast = sanitizeNode((p as { ast?: unknown }).ast as never);
    if (!ast) return null;
    out.push({ id: String((p as { id?: unknown }).id ?? "").slice(0, 60), name: String((p as { name?: unknown }).name ?? "Project").slice(0, 80), ast });
  }
  return out;
}

function cleanUi(raw: unknown, projects: SessionProject[]): SessionUi | null {
  if (!raw || typeof raw !== "object") return null;
  const ids = new Set(projects.map((p) => p.id));
  const active = String((raw as { activeProjectId?: unknown }).activeProjectId ?? "");
  const open = Array.isArray((raw as { openIds?: unknown }).openIds) ? ((raw as { openIds: unknown[] }).openIds.map(String).filter((x) => ids.has(x)).slice(0, 2) as string[]) : [];
  return { activeProjectId: ids.has(active) ? active : projects[0].id, openIds: open.length ? open : [projects[0].id], home: Boolean((raw as { home?: unknown }).home) };
}

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("session");
  if (!validSessionId(id)) return NextResponse.json({ error: "session id missing or malformed" }, { status: 400 });
  const session = await readSession(id);
  if (!session) return NextResponse.json({ none: true });
  return NextResponse.json({ session });
}

export async function PUT(req: Request) {
  if (limited("sync", req, 120, 60_000)) return NextResponse.json({ error: "too many saves, try again in a moment" }, { status: 429, headers: { "retry-after": "60" } });
  const body = (await readJson<Record<string, unknown>>(req)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "send { session, projects, ui }" }, { status: 400 });
  const id = body.session;
  if (!validSessionId(id)) return NextResponse.json({ error: "session id missing or malformed" }, { status: 400 });
  const projects = cleanProjects(body.projects);
  if (!projects) return NextResponse.json({ error: "projects missing or rejected" }, { status: 422 });

  const existing = await readSession(id);
  // Refuse a write built on an older revision: a stale tab must never replace newer work silently.
  const baseRev = typeof body.rev === "number" ? body.rev : null;
  if (existing && baseRev !== null && existing.rev !== baseRev) {
    return NextResponse.json({ error: "a newer save exists on the server", currentRev: existing.rev }, { status: 409 });
  }
  const now = new Date().toISOString();
  let session: Session = existing ?? {
    id,
    projects,
    ui: cleanUi(body.ui, projects),
    rev: 0,
    createdAt: now,
    updatedAt: now,
    versions: [],
  };

  session = {
    ...session,
    projects,
    ui: cleanUi(body.ui, projects) ?? session.ui,
    rev: session.rev + 1,
    updatedAt: now,
  };

  // A version is a full copy of one project's tree, taken by the person from the versions panel.
  const v = body.version as { projectId?: unknown; name?: unknown; ast?: unknown } | undefined;
  if (v && typeof v.projectId === "string") {
    const ast = sanitizeNode(v.ast as never);
    if (!ast) return NextResponse.json({ error: "version tree rejected" }, { status: 422 });
    session = withVersion(session, { id: newVersionId(), projectId: v.projectId, name: String(v.name ?? "Version").slice(0, 80), at: Date.now(), ast });
  }

  const wrote = await writeSession(session);
  if (!wrote.ok) return NextResponse.json({ error: wrote.error ?? "the store refused the write" }, { status: 503 });
  return NextResponse.json({
    ok: true,
    rev: session.rev,
    updatedAt: session.updatedAt,
    versions: session.versions.map((x) => ({ id: x.id, projectId: x.projectId, name: x.name, at: x.at })),
  });
}
