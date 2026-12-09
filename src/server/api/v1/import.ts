import path from "node:path";
import { NextResponse } from "next/server";
import { validSessionId } from "@/lib/server/sessions";
import { importFolder, importRepo, inspectImportedFile, inspectImportedFileFrom, readImportedAsset, readImportedFile, readImportedFileById, type ImportedTextResult } from "@/lib/server/importProject";
import { get, put } from "@/lib/server/storage";
import { dataRoot } from "../../../lib/server/dataDir";
import { canvasSourceCandidates, convertImportedProject } from "@/lib/import/canvasProject";
import { isSafeProjectFilePath, isSafeProjectFileReference, MAX_CODE_BYTES_PER_PROJECT, MAX_CODE_FILE_BYTES, MAX_CODE_FILES_PER_PROJECT, sanitizeProjectCodeFiles, sanitizeProjectCodeIssues, type CodeFileIssue } from "@/lib/codegen/code-files";
import { readBodyLimited } from "@/lib/server/body";

/**
 * Bringing a project in. A session may only read back folders it imported itself, so this route can
 * never be used to read an arbitrary path on the machine.
 */

const ROOT = path.join(dataRoot(), "imports");
// The second import step carries the already-bounded project text map. JSON escapes control
// characters, so its wire size can be several times larger than the 2.5 MB source-text ceiling.
const MAX_IMPORT_BODY_BYTES = 20_000_000;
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
async function readEntry(dir: string, file: string, session: string, includeSensitive = false): Promise<string | null> {
  const root = path.resolve(ROOT);
  const resolved = path.resolve(dir);
  const relative = path.relative(root, resolved);
  const inImports = Boolean(relative && relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
  return inImports ? readImportedFileById(dir, file, session, { includeSensitive }) : readImportedFile(dir, file);
}

async function inspectEntry(dir: string, file: string, session: string): Promise<ImportedTextResult> {
  const root = path.resolve(ROOT);
  const resolved = path.resolve(dir);
  const relative = path.relative(root, resolved);
  const inImports = Boolean(relative && relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
  return inImports ? inspectImportedFileFrom(dir, file, session, { includeSensitive: true }) : inspectImportedFile(dir, file);
}

type ImportedReadFailure = Extract<ImportedTextResult, { ok: false }>;
const ISSUE_BY_READ_REASON: Record<ImportedReadFailure["reason"], CodeFileIssue> = {
  "unsafe-path": "unsupported-path",
  "outside-project": "unreadable",
  unreadable: "unreadable",
  "file-too-large": "file-too-large",
  binary: "binary",
  "invalid-utf8": "invalid-utf8",
};

async function collectCodeFiles(paths: string[], inspect: (file: string) => Promise<ImportedTextResult>) {
  const files: Record<string, string> = {};
  const issues: Record<string, CodeFileIssue> = {};
  let bytes = 0;
  let fileCount = 0;
  const addIssue = (file: string, issue: CodeFileIssue) => Object.defineProperty(issues, file, { value: issue, enumerable: true, configurable: true, writable: true });
  for (const file of paths) {
    if (!isSafeProjectFileReference(file)) continue;
    if (!isSafeProjectFilePath(file)) { addIssue(file, "unsupported-path"); continue; }
    const result = await inspect(file);
    if (!result.ok) {
      addIssue(file, ISSUE_BY_READ_REASON[result.reason]);
      continue;
    }
    const text = result.text;
    const fileBytes = new TextEncoder().encode(text).byteLength;
    if (fileCount >= MAX_CODE_FILES_PER_PROJECT || fileBytes > MAX_CODE_FILE_BYTES || bytes + fileBytes > MAX_CODE_BYTES_PER_PROJECT) {
      addIssue(file, "project-limit");
      continue;
    }
    Object.defineProperty(files, file, { value: text, enumerable: true, configurable: true, writable: true });
    bytes += fileBytes;
    fileCount++;
  }
  return { files, issues, omitted: Object.keys(issues).length };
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
  const text = await readEntry(entry.dir, file, session, true);
  if (text === null) return NextResponse.json({ error: "that file cannot be read" }, { status: 404 });
  return NextResponse.json({ file, text });
}

export async function POST(req: Request) {
  const raw = await readBodyLimited(req, MAX_IMPORT_BODY_BYTES);
  if (raw === null) return NextResponse.json({ error: "request body exceeds the import limit" }, { status: 413 });
  let body: { session?: unknown; action?: unknown; dir?: unknown; kind?: unknown; path?: unknown; url?: unknown; branch?: unknown; codeFiles?: unknown; codeFileIssues?: unknown };
  try { body = JSON.parse(raw) as typeof body; }
  catch { return NextResponse.json({ error: "request body must be valid JSON" }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "request body must be a JSON object" }, { status: 400 });
  const session = typeof body?.session === "string" ? body.session : "";
  if (!validSessionId(session)) return NextResponse.json({ error: "bad session" }, { status: 400 });

  if (body?.action === "canvas") {
    const dir = typeof body.dir === "string" ? body.dir : "";
    const entry = (await readRegistry(session)).find((row) => row.dir === dir);
    if (!entry) return NextResponse.json({ ok: false, message: "That import is not available in this session." }, { status: 403 });
    const providedCodeFiles = body.codeFiles === undefined ? null : sanitizeProjectCodeFiles(body.codeFiles);
    const providedCodeIssues = body.codeFileIssues === undefined ? null : sanitizeProjectCodeIssues(body.codeFileIssues);
    if (body.codeFiles !== undefined && !providedCodeFiles) return NextResponse.json({ ok: false, message: "The source-file map was invalid or exceeded the project Code limits." }, { status: 422 });
    if (body.codeFileIssues !== undefined && !providedCodeIssues) return NextResponse.json({ ok: false, message: "The imported-file status map was invalid or exceeded its project limits." }, { status: 422 });
    const projectCode = providedCodeFiles || providedCodeIssues
      ? { files: providedCodeFiles?.files ?? {}, issues: providedCodeIssues ?? {}, omitted: Object.keys(providedCodeIssues ?? {}).length }
      : await collectCodeFiles(entry.files, (file) => inspectEntry(entry.dir, file, session));
    const sourcePathCount = Object.keys(projectCode.files).length + Object.keys(projectCode.issues).filter((filePath) => !Object.hasOwn(projectCode.files, filePath)).length;
    if (sourcePathCount > MAX_CODE_FILES_PER_PROJECT || Object.keys(projectCode.issues).some((filePath) => Object.hasOwn(projectCode.files, filePath))) {
      return NextResponse.json({ ok: false, message: "The combined source-file list exceeded its project limits or contained conflicting paths." }, { status: 422 });
    }
    const sourceFiles = canvasSourceCandidates(entry.files);
    const readable: { path: string; text: string }[] = [];
    for (const file of sourceFiles) {
      const text = await readEntry(entry.dir, file, session, true);
      if (text !== null && text.length <= 400_000) readable.push({ path: file, text });
    }
    const converted = convertImportedProject(entry.name, readable, { session, dir: entry.dir, availableFiles: entry.files });
    return NextResponse.json({ ...converted, codeFiles: projectCode.files, codeFileIssues: projectCode.issues, codeFilesOmitted: projectCode.omitted }, { status: converted.ok ? 200 : 422 });
  }

  const kind = body?.kind === "repo" ? "repo" : "folder";
  const result =
    kind === "repo"
      ? await importRepo(String(body?.url ?? ""), typeof body?.branch === "string" && body.branch ? body.branch : undefined, session)
      : await importFolder(String(body?.path ?? ""));

  if (!result.ok) return NextResponse.json({ imported: false, failure: result.failure, message: result.message, retryable: result.retryable }, { status: 200 });

  const rows = await readRegistry(session);
  await writeRegistry(session, [...rows.filter((r) => r.dir !== result.dir), { name: result.name, dir: result.dir, files: result.files }]);
  const projectCode = await collectCodeFiles(result.files, (file) => inspectEntry(result.dir, file, session));
  return NextResponse.json({
    imported: true,
    name: result.name,
    dir: result.dir,
    files: result.files,
    codeFiles: projectCode.files,
    codeFileIssues: projectCode.issues,
    codeFilesOmitted: projectCode.omitted,
    fileCount: result.files.length,
    packageManager: result.packageManager,
    framework: result.framework,
    devCommand: result.devCommand,
    truncated: result.truncated,
  });
}
