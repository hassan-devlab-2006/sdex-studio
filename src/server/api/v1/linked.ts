import { NextResponse } from "next/server";
import { readBodyLimited } from "@/lib/server/body";
import { isSafeProjectFilePath } from "@/lib/codegen/code-files";
import { bindFromSources } from "@/lib/linked/bind";
import { applyNodeEdit, type NodeEdit } from "@/lib/linked/transform";
import { parseFile } from "@/lib/linked/locate";
import { instrumentFile, mergeIds } from "@/lib/linked/instrument";
import type { IdMap } from "@/lib/linked/ids";

/**
 * Linking a project to a folder the shell has already read, and the one edit a click makes.
 *
 * The files arrive from the renderer because the shell is the only part of the app that may touch the
 * person's disk: it picks the folder, reads the sources, and hands them over. Converting them to the
 * editor's tree - and finding the one span an edit changes - needs a real parser, so both happen here
 * rather than in the browser.
 *
 * Neither action writes anything. Binding returns the ids it derived; an edit returns the new text of
 * the one file, which the shell then writes atomically. So the app never holds a handle, and a file
 * only changes when the person asked for that change.
 */

export const runtime = "nodejs";

const MAX_BODY_BYTES = 20_000_000;
const MAX_FILES = 400;
const MAX_PATH_LENGTH = 300;
const MAX_SOURCE_LENGTH = 600_000;

type Body = { action?: unknown; id?: unknown; root?: unknown; files?: unknown; file?: unknown; nodePath?: unknown; source?: unknown; edit?: unknown };

type Source = { path: string; text: string };

function sourcesFrom(raw: unknown): { sources: Source[]; rejected: number } {
  if (!Array.isArray(raw)) return { sources: [], rejected: 0 };
  const sources: Source[] = [];
  let rejected = 0;
  const seen = new Set<string>();
  for (const entry of raw.slice(0, MAX_FILES)) {
    const path = typeof (entry as Source)?.path === "string" ? (entry as Source).path : "";
    const text = typeof (entry as Source)?.text === "string" ? (entry as Source).text : "";
    if (!path || path.length > MAX_PATH_LENGTH || !isSafeProjectFilePath(path) || seen.has(path)) {
      rejected += 1;
      continue;
    }
    seen.add(path);
    sources.push({ path, text });
  }
  return { sources, rejected };
}

/** The three edits a click can make, and nothing else: no arbitrary code, no new files. */
function editFrom(raw: unknown): NodeEdit | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as { kind?: unknown; text?: unknown; property?: unknown; value?: unknown };
  if (candidate.kind === "text") {
    return typeof candidate.text === "string" && candidate.text.length <= 4000 ? { kind: "text", text: candidate.text } : null;
  }
  if (candidate.kind === "style" || candidate.kind === "prop") {
    const property = typeof candidate.property === "string" ? candidate.property : "";
    const value = candidate.value === null ? null : typeof candidate.value === "string" ? candidate.value : undefined;
    if (!property || property.length > 120 || value === undefined || (value !== null && value.length > 2000)) return null;
    return candidate.kind === "style" ? { kind: "style", property, value } : { kind: "prop", property, value };
  }
  return null;
}

export async function POST(req: Request) {
  const raw = await readBodyLimited(req, MAX_BODY_BYTES);
  if (raw === null) return NextResponse.json({ ok: false, message: "That request is too large." }, { status: 413 });
  let body: Body;
  try {
    body = JSON.parse(raw) as Body;
  } catch {
    return NextResponse.json({ ok: false, message: "The link request was not valid JSON." }, { status: 400 });
  }

  if (body?.action === "edit") return edit(body);
  if (body?.action === "instrument") return instrument(body);
  if (body?.action === "restore") return restore(body);

  const root = typeof body?.root === "string" ? body.root.trim() : "";
  if (!root || root.length > 4096) return NextResponse.json({ ok: false, message: "The folder path is missing." }, { status: 400 });

  const { sources, rejected } = sourcesFrom(body?.files);
  if (!sources.length) return NextResponse.json({ ok: false, message: "That folder has no readable code or styles in it." }, { status: 422 });

  const id = typeof body?.id === "string" && body.id.trim() ? body.id.trim().slice(0, 64) : "linked";
  const result = await bindFromSources(root, sources, { id, name: root.split(/[\\/]/).filter(Boolean).pop() });
  if (!result.ok) return NextResponse.json({ ok: false, message: result.message }, { status: 422 });

  return NextResponse.json(
    {
      ok: true,
      project: result.project,
      ids: [...result.ids.entries()],
      sources: result.sources,
      skipped: [...result.skipped, ...(rejected ? [{ path: `${rejected} path(s)`, reason: "not a file this project can hold" }] : [])],
    },
    { headers: { "cache-control": "no-store" } },
  );
}

/**
 * The sources a linked project's preview should run: the folder's own files, each element marked with
 * the id of the node that drew it.
 *
 * This is the same pass that produced the id map when the folder was read, so the id a click finds in
 * the DOM is the id the map answers to. It happens here because it needs a real parser, and it happens
 * on the copy that is served - the folder itself is never touched.
 */
async function instrument(body: Body) {
  const { sources } = sourcesFrom(body?.files);
  if (!sources.length) return NextResponse.json({ ok: false, message: "There is nothing to serve." }, { status: 422 });
  const parts: IdMap[] = [];
  const files: { path: string; content: string }[] = [];
  for (const source of sources) {
    if (!/\.(tsx|jsx)$/i.test(source.path)) {
      files.push({ path: source.path, content: source.text });
      continue;
    }
    try {
      const marked = await instrumentFile(source.path, source.text);
      parts.push(marked.ids);
      files.push({ path: source.path, content: marked.source });
    } catch (error) {
      return NextResponse.json({ ok: false, message: `${source.path} could not be marked: ${error instanceof Error ? error.message : "it did not parse"}` }, { status: 422 });
    }
  }
  return NextResponse.json({ ok: true, files, ids: [...mergeIds(parts).entries()] }, { headers: { "cache-control": "no-store" } });
}

/**
 * A whole file put back as it was, which is what undo and redo of a linked edit are.
 *
 * It is not an AST edit - the text is already known exactly - but it still has to be checked before it
 * reaches the disk: the path has to be one this project may write, the size has to be sane, and the
 * text has to parse, so a restore can never leave somebody's file broken.
 */
async function restore(body: Body) {
  const file = typeof body.file === "string" ? body.file : "";
  const source = typeof body.source === "string" ? body.source : "";
  if (!file || file.length > MAX_PATH_LENGTH || !isSafeProjectFilePath(file)) {
    return NextResponse.json({ ok: false, message: "That file is not one this project can write to." }, { status: 422 });
  }
  if (!source || source.length > MAX_SOURCE_LENGTH) {
    return NextResponse.json({ ok: false, message: "The text to restore is missing." }, { status: 422 });
  }
  if (/\.(tsx|jsx)$/i.test(file)) {
    try {
      await parseFile(source, file);
    } catch (error) {
      return NextResponse.json({ ok: false, message: `${file} would not parse after this change: ${error instanceof Error ? error.message : "syntax error"}` }, { status: 422 });
    }
  }
  return NextResponse.json({ ok: true, file, source }, { headers: { "cache-control": "no-store" } });
}

/** One edit, applied to the copy of the file the shell read, returned for the shell to write. */
async function edit(body: Body) {
  const file = typeof body.file === "string" ? body.file : "";
  const nodePath = typeof body.nodePath === "string" ? body.nodePath : undefined;
  const id = typeof body.id === "string" ? body.id : "";
  const source = typeof body.source === "string" ? body.source : "";
  const edit = editFrom(body.edit);
  if (!file || file.length > MAX_PATH_LENGTH || !isSafeProjectFilePath(file)) return NextResponse.json({ ok: false, message: "That file is not one this project can write to." }, { status: 422 });
  if (!id || id.length > MAX_PATH_LENGTH) return NextResponse.json({ ok: false, message: "The element to edit is missing." }, { status: 422 });
  if (!source || source.length > MAX_SOURCE_LENGTH) return NextResponse.json({ ok: false, message: "The file's current text is missing." }, { status: 422 });
  if (!edit) return NextResponse.json({ ok: false, message: "That edit is not one this project can make." }, { status: 422 });

  const result = await applyNodeEdit(source, id, edit, nodePath);
  if (!result.ok) return NextResponse.json({ ok: false, message: result.message }, { status: 422 });
  return NextResponse.json({ ok: true, changed: result.changed, source: result.source, file }, { headers: { "cache-control": "no-store" } });
}
