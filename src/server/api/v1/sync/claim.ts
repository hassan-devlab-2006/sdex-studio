import { NextResponse } from "next/server";
import { readJson } from "@/lib/server/guard";
import { authorize } from "@/lib/server/store";
import { readSession, validSessionId, writeClaim, writeSession } from "@/lib/server/sessions";

/**
 * Adopt an existing editor session with a project key.
 *
 * The person's work already sits in a session record. This binds that record to a project they hold
 * a key for, so an outside agent (REST or MCP) can read and write the same work. Nothing moves: the
 * record keeps its id, its projects and its versions, and only gains an owner.
 *
 * POST { session, projectId, key }  - or the key as `Authorization: Bearer <key>`.
 */
export async function POST(req: Request) {
  const body = (await readJson<Record<string, unknown>>(req)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "send { session, projectId, key }" }, { status: 400 });
  const session = body.session;
  if (!validSessionId(session)) return NextResponse.json({ error: "session id missing or malformed" }, { status: 400 });
  const projectId = typeof body.projectId === "string" ? body.projectId : "";
  if (!projectId) return NextResponse.json({ error: "projectId missing" }, { status: 400 });

  const bearer = typeof body.key === "string" && body.key ? `Bearer ${body.key}` : req.headers.get("authorization");
  const project = authorize(projectId, bearer);
  if (!project) return NextResponse.json({ error: "that key does not open that project" }, { status: 403 });

  const record = await readSession(session);
  if (!record) return NextResponse.json({ error: "no session with that id yet: save once in the editor first" }, { status: 404 });

  const claimed = await writeSession({ ...record, claimedBy: projectId, updatedAt: new Date().toISOString() });
  if (!claimed.ok) return NextResponse.json({ error: claimed.error ?? "the claim could not be stored" }, { status: 503 });
  const index = await writeClaim(projectId, session);
  if (!index.ok) return NextResponse.json({ error: index.error ?? "the claim could not be stored" }, { status: 503 });

  return NextResponse.json({ ok: true, session, projectId, projects: record.projects.map((p) => ({ id: p.id, name: p.name })), rev: record.rev, versions: record.versions.length });
}
