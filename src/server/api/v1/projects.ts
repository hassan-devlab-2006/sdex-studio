import { readJson, createBlocked, clientFingerprint } from "@/lib/server/guard";

import { NextResponse } from "next/server";
import { createProject, newId, CreateLimitError } from "@/lib/server/store";
import { sanitizeNode, validateNode } from "@/lib/ast/validate";

/** Turn a refused creation into the right status: 429 for this client's quota, 503 when the shared store is truly full. */
export function createError(e: unknown): NextResponse {
  const code = (e as CreateLimitError).code;
  if (code === "client-quota") return NextResponse.json({ error: (e as Error).message }, { status: 429, headers: { "retry-after": "600" } });
  if (code === "store-full" || (e as Error).message === "store full") return NextResponse.json({ error: "capacity reached, try again later" }, { status: 503, headers: { "retry-after": "3600" } });
  return NextResponse.json({ error: (e as Error).message }, { status: 409 });
}

/** Connect a project: stores its tree and returns an API key (shown once) and an editor sync token. */
export async function POST(req: Request) {
  if (createBlocked(req)) return NextResponse.json({ error: "too many projects created, try later" }, { status: 429, headers: { "retry-after": "600" } });
  const body = (await readJson<any>(req)) as { name?: string; ast?: unknown } | null;
  if (!body) return NextResponse.json({ error: "send { name } to create a blank project, or { name, ast } to store an existing tree" }, { status: 400 });
  // Name-only create: a blank page root is generated, so an agent never has to hand-write a tree.
  const rawAst = body.ast ?? { id: "root", type: "Page", name: String(body.name ?? "Blank page").slice(0, 80) || "Blank page", props: {}, style: { width: "100%", minHeight: "100%", background: "var(--bg-canvas)", color: "var(--text-primary)" }, children: [] };
  const issues = validateNode(rawAst);
  if (issues.length) return NextResponse.json({ error: `invalid ast: ${issues[0].path} ${issues[0].problem}` }, { status: 422 });
  const safe = sanitizeNode(rawAst as never);
  if (!safe) return NextResponse.json({ error: "ast rejected" }, { status: 422 });
  try {
    const { project, key, syncToken } = await createProject(newId("p"), String(body.name ?? "Project").slice(0, 80), safe, clientFingerprint(req));
    return NextResponse.json({ id: project.id, rev: project.rev, key, syncToken, note: "Store the key now. It is shown once and only its hash is kept." }, { status: 201 });
  } catch (e) {
    return createError(e);
  }
}
