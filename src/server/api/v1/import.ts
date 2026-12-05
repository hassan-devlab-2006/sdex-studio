import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { validSessionId } from "@/lib/server/sessions";
import { importFolder, importRepo, readImportedFile } from "@/lib/server/importProject";
import { dataRoot } from "../../../lib/server/dataDir";

/**
 * Bringing a project in. A session may only read back folders it imported itself, so this route can
 * never be used to read an arbitrary path on the machine.
 */

const ROOT = path.join(dataRoot(), "imports");
const registryFile = (session: string) => path.join(ROOT, `${session}.json`);

async function readRegistry(session: string): Promise<{ name: string; dir: string; files: string[] }[]> {
  try {
    const rows = JSON.parse(await fs.readFile(registryFile(session), "utf8")) as unknown;
    return Array.isArray(rows) ? (rows as { name: string; dir: string; files: string[] }[]) : [];
  } catch {
    return [];
  }
}

async function writeRegistry(session: string, rows: { name: string; dir: string; files: string[] }[]) {
  await fs.mkdir(ROOT, { recursive: true });
  await fs.writeFile(registryFile(session), JSON.stringify(rows.slice(-20), null, 1));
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
  const text = await readImportedFile(entry.dir, file);
  if (text === null) return NextResponse.json({ error: "that file cannot be read" }, { status: 404 });
  return NextResponse.json({ file, text });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { session?: unknown; kind?: unknown; path?: unknown; url?: unknown; branch?: unknown } | null;
  const session = typeof body?.session === "string" ? body.session : "";
  if (!validSessionId(session)) return NextResponse.json({ error: "bad session" }, { status: 400 });

  const kind = body?.kind === "repo" ? "repo" : "folder";
  const result =
    kind === "repo"
      ? await importRepo(String(body?.url ?? ""), typeof body?.branch === "string" && body.branch ? body.branch : undefined)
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
