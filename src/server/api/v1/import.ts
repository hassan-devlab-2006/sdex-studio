import path from "node:path";
import { NextResponse } from "next/server";
import { validSessionId } from "@/lib/server/sessions";
import { importFolder, importRepo, readImportedAsset, readImportedFile, readImportedFileById } from "@/lib/server/importProject";
import { get, put } from "@/lib/server/storage";
import { dataRoot } from "../../../lib/server/dataDir";
import { canvasSourceCandidates, convertImportedProject } from "@/lib/import/canvasProject";

/**
 * Bringing a project in. A session may only read back folders it imported itself, so this route can
 * never be used to read an arbitrary path on the machine.
 */

const ROOT = path.join(dataRoot(), "imports");
type Row = { name: string; dir: string; files: string[] };
// The registry of what a session imported is durable too: on Vercel a file under /tmp is gone after a cold
// start, and then a person's own import would answer "not imported in this session". storage is blob on
// Vercel and the data folder on a machine, so the same two calls work in both.
const registryKey = (session: string) => `imports/registry/${session}.json`;

async function readRegistry(session: string): Promise<Row[]> {
  try {
    const r = await get(registryKey(session), { access: "private", useCache: false });
    if (!r || r.statusCode !== 200 || !r.stream) return [];
    const rows = JSON.parse(await new Response(r.stream).text()) as unknown;
    return Array.isArray(rows) ? (rows as Row[]) : [];
  } catch {
    return [];
  }
}

async function writeRegistry(session: string, rows: Row[]) {
  await put(registryKey(session), JSON.stringify(rows.slice(-20)), { access: "private", allowOverwrite: true, addRandomSuffix: false, contentType: "application/json" });
}

/** A repository clone is read through the durable path; a folder the person pointed at is read where it is. */
async function readEntry(dir: string, file: string, session: string): Promise<string | null> {
  const inImports = path.resolve(dir).startsWith(path.resolve(ROOT) + path.sep);
  return inImports ? readImportedFileById(dir, file, session) : readImportedFile(dir, file);
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const session = url.searchParams.get("session") ?? "";
  if (!validSessionId(session)) return NextResponse.json({ error: "bad session" }, { status: 400 });
  const imported = await readRegistry(session);
  if (url.searchParams.get("list")) return NextResponse.json({ imported: imported.map(({ name, dir, files }) => ({ name, dir, fileCount: files.length, files })) });
  const dir = url.searchParams.get("dir") ?? "";
  const file = url.searchParams.get("file") ?? "";
  const entry = imported.find((row) => row.dir === dir);
  if (!entry) return NextResponse.json({ error: "that folder was not imported in this session" }, { status: 403 });
  if (url.searchParams.get("asset") === "1") {
    const asset = await readImportedAsset(entry.dir, file, session);
    if (!asset) return NextResponse.json({ error: "that image cannot be read" }, { status: 404 });
    return new Response(new Uint8Array(asset.data), { headers: { "content-type": asset.mime, "cache-control": "private, max-age=60", "x-content-type-options": "nosniff" } });
  }
  const text = await readEntry(entry.dir, file, session);
  if (text === null) return NextResponse.json({ error: "that file cannot be read" }, { status: 404 });
  return NextResponse.json({ file, text });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { session?: unknown; action?: unknown; dir?: unknown; kind?: unknown; path?: unknown; url?: unknown; branch?: unknown } | null;
  const session = typeof body?.session === "string" ? body.session : "";
  if (!validSessionId(session)) return NextResponse.json({ error: "bad session" }, { status: 400 });

  if (body?.action === "canvas") {
    const dir = typeof body.dir === "string" ? body.dir : "";
    const entry = (await readRegistry(session)).find((row) => row.dir === dir);
    if (!entry) return NextResponse.json({ ok: false, message: "That import is not available in this session." }, { status: 403 });
    const sourceFiles = canvasSourceCandidates(entry.files);
    const readable: { path: string; text: string }[] = [];
    for (const file of sourceFiles) {
      const text = await readEntry(entry.dir, file, session);
      if (text !== null && text.length <= 400_000) readable.push({ path: file, text });
    }
    const converted = convertImportedProject(entry.name, readable, { session, dir: entry.dir, availableFiles: entry.files });
    return NextResponse.json(converted, { status: converted.ok ? 200 : 422 });
  }

  const kind = body?.kind === "repo" ? "repo" : "folder";
  const result =
    kind === "repo"
      ? await importRepo(String(body?.url ?? ""), typeof body?.branch === "string" && body.branch ? body.branch : undefined, session)
      : await importFolder(String(body?.path ?? ""));

  if (!result.ok) return NextResponse.json({ imported: false, failure: result.failure, message: result.message, retryable: result.retryable }, { status: 200 });

  const rows = await readRegistry(session);
  await writeRegistry(session, [...rows.filter((r) => r.dir !== result.dir), { name: result.name, dir: result.dir, files: result.files }]);
  return NextResponse.json({
    imported: true,
    name: result.name,
    dir: result.dir,
    files: result.files.slice(0, 500),
    fileCount: result.files.length,
    packageManager: result.packageManager,
    framework: result.framework,
    devCommand: result.devCommand,
    truncated: result.truncated,
  });
}
