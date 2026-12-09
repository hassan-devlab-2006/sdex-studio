import { NextResponse } from "next/server";
import { limited } from "@/lib/server/guard";
import { readJsonLimited } from "@/lib/server/body";
import { sanitizeNode } from "@/lib/ast/validate";
import { MAX_CODE_BYTES_PER_SESSION, MAX_CODE_FILES_PER_PROJECT, sanitizeProjectCodeFiles, sanitizeProjectCodeIssues } from "@/lib/codegen/code-files";
import { newVersionId, readClaim, readSession, validSessionId, withVersion, writeSession, type Session, type SessionProject, type SessionUi } from "@/lib/server/sessions";
import { authorize } from "@/lib/server/store";
import { MAX_PROJECTS } from "@/lib/server/limits";
import { MAX_OPEN_PROJECTS, restoreOpenProjects } from "@/lib/editor/openProjects";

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
// The saved Code text has its own 3 MB ceiling; JSON may escape control characters and nearly
// multiply that size, so the bounded request must leave room for the serialized project tree too.
const MAX_SYNC_BODY_BYTES = 24_000_000;

function cleanProjects(raw: unknown): SessionProject[] | null {
  if (!Array.isArray(raw) || !raw.length || raw.length > MAX_PROJECTS) return null;
  const out: SessionProject[] = [];
  let sessionCodeBytes = 0;
  for (const p of raw) {
    if (!p || typeof p !== "object") return null;
    const ast = sanitizeNode((p as { ast?: unknown }).ast as never);
    if (!ast) return null;
    const rawCodeFiles = (p as { codeFiles?: unknown }).codeFiles;
    const codeFiles = rawCodeFiles === undefined ? null : sanitizeProjectCodeFiles(rawCodeFiles);
    if (rawCodeFiles !== undefined && !codeFiles) return null;
    const rawCodeFileIssues = (p as { codeFileIssues?: unknown }).codeFileIssues;
    const codeFileIssues = rawCodeFileIssues === undefined ? null : sanitizeProjectCodeIssues(rawCodeFileIssues);
    if (rawCodeFileIssues !== undefined && !codeFileIssues) return null;
    const codePaths = new Set(Object.keys(codeFiles?.files ?? {}));
    const issuePaths = Object.keys(codeFileIssues ?? {});
    if (issuePaths.some((filePath) => codePaths.has(filePath)) || codePaths.size + issuePaths.length > MAX_CODE_FILES_PER_PROJECT) return null;
    if (codeFiles) {
      sessionCodeBytes += codeFiles.bytes;
      if (sessionCodeBytes > MAX_CODE_BYTES_PER_SESSION) return null;
    }
    out.push({
      id: String((p as { id?: unknown }).id ?? "").slice(0, 60),
      name: String((p as { name?: unknown }).name ?? "Project").slice(0, 80),
      ast,
      ...(rawCodeFiles === undefined ? {} : { codeFiles: codeFiles!.files }),
      ...(rawCodeFileIssues === undefined ? {} : { codeFileIssues: codeFileIssues! }),
    });
  }
  return out;
}

function cleanUi(raw: unknown, projects: SessionProject[]): SessionUi | null {
  if (!raw || typeof raw !== "object") return null;
  const ids = new Set(projects.map((p) => p.id));
  const active = String((raw as { activeProjectId?: unknown }).activeProjectId ?? "");
  const activeProjectId = ids.has(active) ? active : projects[0].id;
  const openIds = restoreOpenProjects((raw as { openIds?: unknown }).openIds, projects.map((project) => project.id), activeProjectId, MAX_OPEN_PROJECTS);
  return { activeProjectId, openIds, home: Boolean((raw as { home?: unknown }).home) };
}

/**
 * Which record this request is about: the session id the browser holds, or - for an outside agent -
 * the session claimed by the project its key opens.
 */
async function resolve(req: Request, url: URL): Promise<{ id?: string; error?: NextResponse }> {
  const session = url.searchParams.get("session");
  if (session) return validSessionId(session) ? { id: session } : { error: NextResponse.json({ error: "session id malformed" }, { status: 400 }) };
  const projectId = url.searchParams.get("project");
  if (!projectId) return { error: NextResponse.json({ error: "send a session id, or a project with its key" }, { status: 400 }) };
  if (!authorize(projectId, req.headers.get("authorization"))) return { error: NextResponse.json({ error: "that key does not open that project" }, { status: 403 }) };
  const claimed = await readClaim(projectId);
  if (!claimed) return { error: NextResponse.json({ error: "no editor session is claimed by that project yet" }, { status: 404 }) };
  return { id: claimed };
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const { id, error } = await resolve(req, url);
  if (error) return error;
  const session = await readSession(id!);
  if (!session) return NextResponse.json({ none: true });
  // meta=1 is the cheap check the editor polls: just enough to know whether anything moved.
  if (url.searchParams.get("meta") === "1") {
    return NextResponse.json({ session: { id: session.id, rev: session.rev, updatedAt: session.updatedAt, claimedBy: session.claimedBy ?? null, versions: session.versions.length, projects: session.projects.map((p) => ({ id: p.id, name: p.name })) } });
  }
  return NextResponse.json({ session });
}

export async function PUT(req: Request) {
  if (limited("sync", req, 120, 60_000)) return NextResponse.json({ error: "too many saves, try again in a moment" }, { status: 429, headers: { "retry-after": "60" } });
  const body = (await readJsonLimited<Record<string, unknown>>(req, MAX_SYNC_BODY_BYTES)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "send { session, projects, ui }" }, { status: 400 });
  const url = new URL(req.url);
  const asked = typeof body.session === "string" ? body.session : null;
  const resolved = await resolve(req, url);
  const id = asked && validSessionId(asked) ? asked : resolved.id;
  if (!id) return resolved.error ?? NextResponse.json({ error: "session id missing or malformed" }, { status: 400 });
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
