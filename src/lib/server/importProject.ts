import fs from "node:fs/promises";
import type { Dirent } from "node:fs";
import path from "node:path";
import git from "isomorphic-git";
import http from "isomorphic-git/http/node";
import { frameworks } from "@vercel/frameworks";
import { classifyCloneFailure, looksLikeProject, packageManagerFor, type ImportFailure, type ImportSource } from "@/lib/import/state";
import { detectFramework, type PackageFacts } from "@/lib/import/framework";
import { dataRoot } from "./dataDir";

/**
 * Bringing a project in from outside the editor.
 *
 * Two paths, one result: a folder already on the machine is read where it is; a repository URL is
 * cloned into our own store first. Either way the caller gets the file list, the package manager the
 * project was written with, and the framework its own config files name.
 *
 * Nothing is trusted to be a project until something at its root says so, and a clone is journalled
 * before it starts so an interrupted one can be removed instead of left as a half-project.
 */

const ROOT = path.join(dataRoot());
const IMPORTS = path.join(ROOT, "imports");
const JOURNAL = path.join(ROOT, "import-journal.json");

const SKIP = new Set(["node_modules", ".git", ".next", "dist", "build", "out", ".turbo", ".cache", "coverage"]);
const MAX_FILES = 4000;

export type ImportResult =
  | {
      ok: true;
      source: ImportSource;
      name: string;
      dir: string;
      files: string[];
      packageManager: "npm" | "pnpm" | "yarn" | "bun" | null;
      framework: string | null;
      devCommand: string | null;
      truncated: boolean;
    }
  | { ok: false; failure: ImportFailure; message: string; retryable: boolean };

/** Every file under a directory, relative, with the heavy folders left out. */
export async function listFiles(dir: string, limit = MAX_FILES): Promise<string[]> {
  const out: string[] = [];
  const walk = async (current: string, prefix: string) => {
    if (out.length >= limit) return;
    let entries: Dirent[];
    try {
      entries = await fs.readdir(current, { withFileTypes: true, encoding: "utf8" });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (out.length >= limit) return;
      if (entry.name.startsWith(".") && entry.name !== ".env.example") continue;
      if (SKIP.has(entry.name)) continue;
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) await walk(path.join(current, entry.name), rel);
      else out.push(rel);
    }
  };
  await walk(dir, "");
  return out;
}

type JournalRow = { id: string; startedAt: string; source: ImportSource; target: string; owner: string; phase: string };

async function readJournal(): Promise<JournalRow[]> {
  try {
    const rows = JSON.parse(await fs.readFile(JOURNAL, "utf8")) as unknown;
    return Array.isArray(rows) ? (rows as JournalRow[]) : [];
  } catch {
    return [];
  }
}

async function writeJournal(rows: JournalRow[]) {
  await fs.mkdir(ROOT, { recursive: true });
  await fs.writeFile(JOURNAL, JSON.stringify(rows.slice(-100), null, 1));
}

/** What a package.json declares, so a framework can be recognised by what the project depends on. */
async function readPackage(dir: string): Promise<PackageFacts> {
  try {
    const text = await fs.readFile(path.join(dir, "package.json"), "utf8");
    const raw = JSON.parse(text) as Record<string, unknown>;
    const deps = new Set<string>();
    for (const field of ["dependencies", "devDependencies", "peerDependencies"]) {
      const group = raw[field];
      if (group && typeof group === "object") for (const name of Object.keys(group as Record<string, unknown>)) deps.add(name);
    }
    return { deps, text };
  } catch {
    return { deps: new Set(), text: "" };
  }
}

/** A folder that is already on the machine: read it where it is, copy nothing. */
export async function importFolder(dir: string): Promise<ImportResult> {
  const resolved = path.resolve(dir);
  const files = await listFiles(resolved);
  if (!files.length) return { ok: false, failure: "not-a-project", message: "That folder is empty.", retryable: false };
  if (!looksLikeProject(files)) {
    return { ok: false, failure: "not-a-project", message: "No package.json or index file at the root of that folder.", retryable: false };
  }
  const found = detectFramework(files, await readPackage(resolved));
  return {
    ok: true,
    source: { kind: "folder", path: resolved },
    name: path.basename(resolved) || "Imported project",
    dir: resolved,
    files,
    packageManager: packageManagerFor(files),
    framework: found.name,
    devCommand: found.devCommand,
    truncated: files.length >= MAX_FILES,
  };
}

/** A repository: clone into our own store, journalled first so an interrupted clone is removable. */
export async function importRepo(url: string, branch?: string, owner = process.pid.toString()): Promise<ImportResult> {
  if (!/^(https?:\/\/|git@)/.test(url)) {
    return { ok: false, failure: "not-a-project", message: "That does not look like a repository URL.", retryable: false };
  }
  const id = `imp_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const target = path.join(IMPORTS, id);
  const rows = await readJournal();
  await writeJournal([...rows, { id, startedAt: new Date().toISOString(), source: { kind: "repo", url, ...(branch ? { branch } : {}) }, target, owner, phase: "cloning" }]);

  try {
    await fs.mkdir(target, { recursive: true });
    await git.clone({
      fs,
      http,
      dir: target,
      url,
      ...(branch ? { ref: branch } : {}),
      singleBranch: true,
      depth: 1,
      noTags: true,
    });
  } catch (error) {
    await fs.rm(target, { recursive: true, force: true }).catch(() => {});
    const text = error instanceof Error ? `${error.message}` : String(error);
    const failure = classifyCloneFailure(text);
    await writeJournal((await readJournal()).map((r) => (r.id === id ? { ...r, phase: "failed" } : r)));
    return {
      ok: false,
      failure,
      message: failure === "auth" ? "The repository refused the connection." : failure === "not-shared" ? "That repository is not shared with this account." : failure === "network" ? "The network dropped before the clone finished." : text.slice(0, 300),
      retryable: failure !== "not-shared",
    };
  }

  const files = await listFiles(target);
  if (!looksLikeProject(files)) {
    await fs.rm(target, { recursive: true, force: true }).catch(() => {});
    await writeJournal((await readJournal()).map((r) => (r.id === id ? { ...r, phase: "failed" } : r)));
    return { ok: false, failure: "not-a-project", message: "The repository has no package.json or index file at its root.", retryable: false };
  }
  const found = detectFramework(files, await readPackage(target));
  await writeJournal((await readJournal()).map((r) => (r.id === id ? { ...r, phase: "done" } : r)));
  const name = url.replace(/\.git$/, "").split("/").filter(Boolean).pop() ?? "Imported project";
  return {
    ok: true,
    source: { kind: "repo", url, ...(branch ? { branch } : {}) },
    name,
    dir: target,
    files,
    packageManager: packageManagerFor(files),
    framework: found.name,
    devCommand: found.devCommand,
    truncated: files.length >= MAX_FILES,
  };
}

/** Read one file of an imported project, so the code view has something real to show. */
/** Read a file from an import this server made. Refuses a dir outside the imports root, so the
 *  same read cannot be pointed at an arbitrary path on the machine. */
export async function readImportedFileById(dir: string, file: string): Promise<string | null> {
  const root = path.resolve(IMPORTS);
  const resolved = path.resolve(dir);
  if (!resolved.startsWith(root + path.sep)) return null;
  return readImportedFile(resolved, file);
}

export async function readImportedFile(dir: string, file: string): Promise<string | null> {
  const resolved = path.resolve(dir, file);
  if (!resolved.startsWith(path.resolve(dir))) return null;
  try {
    const stat = await fs.stat(resolved);
    if (!stat.isFile() || stat.size > 400_000) return null;
    return await fs.readFile(resolved, "utf8");
  } catch {
    return null;
  }
}
