import fs from "node:fs/promises";
import type { Dirent } from "node:fs";
import path from "node:path";
import git from "isomorphic-git";
import http from "isomorphic-git/http/node";
import { frameworks } from "@vercel/frameworks";
import { classifyCloneFailure, looksLikeProject, packageManagerFor, type ImportFailure, type ImportSource } from "@/lib/import/state";
import { detectFramework, type PackageFacts } from "@/lib/import/framework";
import { MAX_CODE_FILE_BYTES } from "@/lib/codegen/code-files";
import { dataRoot } from "./dataDir";
import { del, get, list, put } from "./storage";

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

function isWithin(root: string, candidate: string): boolean {
  const relative = path.relative(root, candidate);
  return relative === "" || (relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}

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
      /** True when the readable text of the clone was saved to durable storage and survives a cold start. */
      durable?: boolean;
      durableFiles?: number;
      durableError?: string;
    }
  | { ok: false; failure: ImportFailure; message: string; retryable: boolean };

/** Every file under a directory, relative, with the heavy folders left out. */
export async function listFiles(
  dir: string,
  limit = MAX_FILES,
  options: { allowRuntimeRoot?: boolean } = {},
): Promise<string[]> {
  const out: string[] = [];
  const localData = path.resolve(dataRoot());
  const resolvedDir = path.resolve(dir);
  if (!options.allowRuntimeRoot && isWithin(localData, resolvedDir)) return out;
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
      if (SKIP.has(entry.name)) continue;
      const absolute = path.resolve(current, entry.name);
      if (absolute === localData) continue;
      if (entry.isSymbolicLink()) {
        const real = await fs.realpath(absolute).catch(() => null);
        if (real && isWithin(localData, real)) continue;
      }
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) await walk(absolute, rel);
      else out.push(rel);
    }
  };
  await walk(resolvedDir, "");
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

/* ------------------------ durability: a clone must outlive the instance that made it ------------------------ */

const BUNDLE_MAX_BYTES = 24 * 1024 * 1024;
const FILE_MAX_BYTES = 400_000; // The private clone cache is intentionally smaller than a project Code file.
const IMPORT_ID = /^imp_[a-z0-9]+$/;
/** How long a stored clone is kept before the next import prunes it. */
export const BUNDLE_TTL_DAYS = 30;
const metaKey = (id: string) => `imports/${id}/meta.json`;
const bundleKey = (id: string) => `imports/${id}/bundle.json`;

/**
 * Never written to the durable *import-clone cache*: version-control internals, keys, credentials and local
 * environment files. This does not filter the user's project Code files; once a person imports a project,
 * its readable text sources are attached to that project and follow its normal save settings.
 */
const NEVER_STORE: RegExp[] = [
  /(^|\/)\.git(\/|$)/i,
  /(^|\/)\.(aws|ssh|gnupg|docker|kube|azure)(\/|$)/i,
  /(^|\/)\.env$/i,
  /(^|\/)\.env\.(?!example$)[^/]+$/i, // .env.local, .env.production; .env.example is a template, not a secret
  /(^|\/)\.npmrc$/i,
  /(^|\/)\.netrc$/i,
  /(^|\/)\.git-credentials$/i,
  /(^|\/)\.pgpass$/i,
  /(^|\/)id_(rsa|dsa|ecdsa|ed25519)(\.pub)?$/i,
  /\.(pem|key|p12|pfx|jks|keystore|crt|cer|der)$/i,
  /(^|\/)(credentials|secrets?)(\.|$)/i,
  /(^|\/)service[-_]?account[^/]*\.json$/i,
];
/** The same list as readable text, so a report can say exactly what is excluded. */
export const NEVER_STORE_RULES: string[] = NEVER_STORE.map((r) => String(r));
const storable = (rel: string) => !NEVER_STORE.some((r) => r.test(rel));

export type ImportMeta = { id: string; owner: string; savedAt: string; expiresAt: string; kept: number; skipped: number };

/** The record that says who owns an import and when it expires. Small on purpose: it is read on every read. */
export async function importMeta(id: string): Promise<ImportMeta | null> {
  if (!IMPORT_ID.test(id)) return null;
  try {
    const r = await get(metaKey(id), { access: "private", useCache: false });
    if (!r || r.statusCode !== 200 || !r.stream) return null;
    return JSON.parse(await new Response(r.stream).text()) as ImportMeta;
  } catch {
    return null;
  }
}

/**
 * Copy the readable text of a clone into durable storage, owned by the project that asked for the import.
 * On Vercel the clone itself lives in /tmp, which a cold start empties, so a later read on another instance
 * would find nothing. Binary files, files over the clone-cache ceiling, anything on the deny list and anything past
 * the bundle budget are left out; the returned counts say what was kept.
 */
export async function persistImport(id: string, dir: string, files: string[], owner: string): Promise<{ ok: boolean; kept: number; skipped: number; error?: string }> {
  if (!IMPORT_ID.test(id) || !owner) return { ok: false, kept: 0, skipped: files.length };
  const bundle: Record<string, string> = {};
  let bytes = 0;
  let skipped = 0;
  const root = path.resolve(dir);
  const realRoot = await fs.realpath(root).catch(() => null);
  if (!realRoot) return { ok: false, kept: 0, skipped: files.length, error: "import directory is unavailable" };
  for (const rel of files) {
    try {
      if (!storable(rel)) { skipped += 1; continue; }
      const abs = path.resolve(root, rel);
      if (!isWithin(root, abs) || abs === root) { skipped += 1; continue; }
      const realFile = await fs.realpath(abs);
      if (!isWithin(realRoot, realFile)) { skipped += 1; continue; }
      const stat = await fs.stat(realFile);
      if (!stat.isFile() || stat.size > FILE_MAX_BYTES || bytes + stat.size > BUNDLE_MAX_BYTES) { skipped += 1; continue; }
      const buf = await fs.readFile(realFile);
      if (buf.includes(0)) { skipped += 1; continue; }
      let text: string;
      try { text = new TextDecoder("utf-8", { fatal: true }).decode(buf); }
      catch { skipped += 1; continue; }
      bundle[rel] = text;
      bytes += stat.size;
    } catch {
      skipped += 1;
    }
  }
  const now = Date.now();
  const meta: ImportMeta = {
    id,
    owner,
    savedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + BUNDLE_TTL_DAYS * 86_400_000).toISOString(),
    kept: Object.keys(bundle).length,
    skipped,
  };
  try {
    await put(bundleKey(id), JSON.stringify({ id, files: bundle }), { access: "private", allowOverwrite: true, addRandomSuffix: false, contentType: "application/json" });
    await put(metaKey(id), JSON.stringify(meta), { access: "private", allowOverwrite: true, addRandomSuffix: false, contentType: "application/json" });
    return { ok: true, kept: meta.kept, skipped };
  } catch (e) {
    await del(bundleKey(id)).catch(() => {});
    return { ok: false, kept: 0, skipped: files.length, error: (e as Error)?.message ?? String(e) };
  }
}

/** Put a persisted clone back on this instance's disk. False when there is no durable copy for this owner. */
export async function rehydrateImport(id: string, dir: string, owner: string): Promise<boolean> {
  if (!IMPORT_ID.test(id)) return false;
  const meta = await importMeta(id);
  if (!meta || meta.owner !== owner) return false; // authorization, not just a path
  try {
    const r = await get(bundleKey(id), { access: "private", useCache: false });
    if (!r || r.statusCode !== 200 || !r.stream) return false;
    const body = JSON.parse(await new Response(r.stream).text()) as { files?: Record<string, string> };
    const root = path.resolve(dir);
    const importsRoot = path.resolve(IMPORTS);
    if (path.basename(root) !== id || !isWithin(importsRoot, root) || root === importsRoot) return false;
    await fs.mkdir(root, { recursive: true });
    const realDataRoot = await fs.realpath(dataRoot());
    const realImportsRoot = await fs.realpath(importsRoot);
    const realRoot = await fs.realpath(root);
    if (!isWithin(realDataRoot, realImportsRoot) || !isWithin(realImportsRoot, realRoot)) return false;
    for (const [rel, text] of Object.entries(body.files ?? {})) {
      if (!storable(rel)) continue;
      const abs = path.resolve(root, rel);
      if (abs === root || !isWithin(root, abs)) continue; // a stored path can never write outside the clone
      await fs.mkdir(path.dirname(abs), { recursive: true });
      const realParent = await fs.realpath(path.dirname(abs));
      if (!isWithin(realRoot, realParent)) continue;
      const existing = await fs.lstat(abs).catch(() => null);
      if (existing?.isSymbolicLink()) continue;
      await fs.writeFile(abs, text);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * The cleanup rule: a stored clone lives BUNDLE_TTL_DAYS from the import, and every import sweeps the expired
 * ones. Passing an owner instead removes that owner's bundles whatever their age, for an explicit purge.
 */
export async function pruneImports(owner?: string): Promise<{ removed: number }> {
  let removed = 0;
  try {
    const listing = (await list({ prefix: "imports/" })) as { blobs?: { pathname: string }[] };
    const now = Date.now();
    for (const b of listing.blobs ?? []) {
      if (!/\/meta\.json$/.test(b.pathname)) continue;
      const id = b.pathname.split("/")[1] ?? "";
      const meta = await importMeta(id);
      if (!meta) {
        // A bundle with no record is an orphan (an import made before owners existed): it can never be read,
        // so the sweep removes it rather than leaving it in storage forever.
        if (!owner) {
          await del(bundleKey(id)).catch(() => {});
          removed += 1;
        }
        continue;
      }
      const expired = Date.parse(meta.expiresAt) < now;
      const purge = owner ? meta.owner === owner : expired;
      if (!purge) continue;
      await del(metaKey(id)).catch(() => {});
      await del(bundleKey(id)).catch(() => {});
      await fs.rm(path.join(IMPORTS, id), { recursive: true, force: true }).catch(() => {});
      removed += 1;
    }
  } catch {
    /* pruning is best effort: a failure here never fails an import */
  }
  return { removed };
}

let lastPrune = 0;
async function sweepExpired() {
  if (Date.now() - lastPrune < 3_600_000) return;
  lastPrune = Date.now();
  await pruneImports();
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

  const files = await listFiles(target, MAX_FILES, { allowRuntimeRoot: true });
  if (!looksLikeProject(files)) {
    await fs.rm(target, { recursive: true, force: true }).catch(() => {});
    await writeJournal((await readJournal()).map((r) => (r.id === id ? { ...r, phase: "failed" } : r)));
    return { ok: false, failure: "not-a-project", message: "The repository has no package.json or index file at its root.", retryable: false };
  }
  const found = detectFramework(files, await readPackage(target));
  const saved = await persistImport(id, target, files, owner);
  await sweepExpired();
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
    durable: saved.ok,
    durableFiles: saved.kept,
    durableError: saved.error,
  };
}

/** Read one file of an imported project, so the code view has something real to show. */
/** Read a file from an import this server made. Refuses a dir outside the imports root, so the
 *  same read cannot be pointed at an arbitrary path on the machine. */
export type ImportedRead = { text: string; from: "disk" | "blob" };

/**
 * Read one file of an import for the project that owns it. A dir under the imports root is resolved to its
 * import id, and the import's owner must be the caller: a key for one project cannot read another project's
 * clone, and a request with no project is refused. Sensitive files are denied by default; the explicit
 * project-Code import path may opt in while attaching the user's source files to that saved project.
 */
export async function readImportedFileFrom(dir: string, file: string, owner: string, options: { includeSensitive?: boolean } = {}): Promise<ImportedRead | null> {
  if (!owner) return null;
  const root = path.resolve(IMPORTS);
  const resolved = path.resolve(dir);
  const relativeDir = path.relative(root, resolved);
  if (!relativeDir || !isWithin(root, resolved) || relativeDir.split(path.sep).length !== 1) return null;
  const id = relativeDir;
  if (!IMPORT_ID.test(id)) return null;
  const realDataRoot = await fs.realpath(dataRoot()).catch(() => null);
  const realRoot = await fs.realpath(root).catch(() => null);
  const realDir = await fs.realpath(resolved).catch(() => null);
  if (realRoot && realDataRoot && !isWithin(realDataRoot, realRoot)) return null;
  // A missing clone is valid: after ownership is checked below, rehydrateImport restores it from storage.
  if (realRoot && realDir && !isWithin(realRoot, realDir)) return null;
  if (realDir && !realRoot) return null;
  const meta = await importMeta(id);
  if (!meta || meta.owner !== owner) return null;
  if (Date.parse(meta.expiresAt) < Date.now()) return null;
  if (!options.includeSensitive && !storable(file)) return null;
  const first = await readImportedFile(resolved, file);
  if (first !== null) return { text: first, from: "disk" };
  // Not on this instance's disk: it may be a clone another instance made, or one a cold start emptied.
  if (!(await rehydrateImport(id, path.join(root, id), owner))) return null;
  const text = await readImportedFile(resolved, file);
  return text === null ? null : { text, from: "blob" };
}

export async function readImportedFileById(dir: string, file: string, owner: string, options: { includeSensitive?: boolean } = {}): Promise<string | null> {
  const read = await readImportedFileFrom(dir, file, owner, options);
  return read?.text ?? null;
}

export type ImportedTextResult =
  | { ok: true; text: string }
  | { ok: false; reason: "unsafe-path" | "outside-project" | "unreadable" | "file-too-large" | "binary" | "invalid-utf8" };

/** Read a bounded, strict UTF-8 text file without ever silently decoding or truncating its bytes. */
export async function inspectImportedFile(dir: string, file: string): Promise<ImportedTextResult> {
  const base = path.resolve(dir);
  const resolved = path.resolve(base, file);
  if (resolved === base || !isWithin(base, resolved)) return { ok: false, reason: "unsafe-path" };
  try {
    const realBase = await fs.realpath(base);
    const realFile = await fs.realpath(resolved);
    if (!isWithin(realBase, realFile)) return { ok: false, reason: "outside-project" };
    const stat = await fs.stat(realFile);
    if (!stat.isFile()) return { ok: false, reason: "unreadable" };
    if (stat.size > MAX_CODE_FILE_BYTES) return { ok: false, reason: "file-too-large" };
    const data = await fs.readFile(realFile);
    if (data.includes(0)) return { ok: false, reason: "binary" };
    try {
      return { ok: true, text: new TextDecoder("utf-8", { fatal: true }).decode(data) };
    } catch {
      return { ok: false, reason: "invalid-utf8" };
    }
  } catch {
    return { ok: false, reason: "unreadable" };
  }
}

/** Inspect a repository import only for its owner; Code import may explicitly include sensitive text. */
export async function inspectImportedFileFrom(
  dir: string,
  file: string,
  owner: string,
  options: { includeSensitive?: boolean } = {},
): Promise<ImportedTextResult> {
  if (!owner) return { ok: false, reason: "unreadable" };
  const importsRoot = path.resolve(IMPORTS);
  const resolved = path.resolve(dir);
  const relativeDir = path.relative(importsRoot, resolved);
  if (!relativeDir || !isWithin(importsRoot, resolved) || relativeDir.split(path.sep).length !== 1 || !IMPORT_ID.test(relativeDir)) {
    return { ok: false, reason: "unsafe-path" };
  }
  const realDataRoot = await fs.realpath(dataRoot()).catch(() => null);
  const realRoot = await fs.realpath(importsRoot).catch(() => null);
  const realDir = await fs.realpath(resolved).catch(() => null);
  if (realRoot && realDataRoot && !isWithin(realDataRoot, realRoot)) return { ok: false, reason: "outside-project" };
  if (realRoot && realDir && !isWithin(realRoot, realDir)) return { ok: false, reason: "outside-project" };
  if (realDir && !realRoot) return { ok: false, reason: "outside-project" };
  const meta = await importMeta(relativeDir);
  if (!meta || meta.owner !== owner || Date.parse(meta.expiresAt) < Date.now()) return { ok: false, reason: "unreadable" };
  if (!options.includeSensitive && !storable(file)) return { ok: false, reason: "unreadable" };

  const first = await inspectImportedFile(resolved, file);
  if (first.ok || first.reason !== "unreadable") return first;
  if (!(await rehydrateImport(relativeDir, path.join(importsRoot, relativeDir), owner))) return first;
  return inspectImportedFile(resolved, file);
}

export async function readImportedFile(dir: string, file: string): Promise<string | null> {
  const result = await inspectImportedFile(dir, file);
  return result.ok ? result.text : null;
}

const IMPORT_IMAGE_TYPES: Record<string, { mime: string; signature: (data: Buffer) => boolean }> = {
  ".png": { mime: "image/png", signature: (data) => data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
  ".jpg": { mime: "image/jpeg", signature: (data) => data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff },
  ".jpeg": { mime: "image/jpeg", signature: (data) => data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff },
  ".gif": { mime: "image/gif", signature: (data) => data.length >= 6 && ["GIF87a", "GIF89a"].includes(data.subarray(0, 6).toString("ascii")) },
  ".webp": { mime: "image/webp", signature: (data) => data.length >= 12 && data.subarray(0, 4).toString("ascii") === "RIFF" && data.subarray(8, 12).toString("ascii") === "WEBP" },
};

/** Serve a bounded raster image from an imported project without exposing arbitrary local paths. */
export async function readImportedAsset(dir: string, file: string, owner: string): Promise<{ data: Buffer; mime: string } | null> {
  if (!owner) return null;
  const extension = path.extname(file).toLowerCase();
  const imageType = IMPORT_IMAGE_TYPES[extension];
  if (!imageType) return null;
  const base = path.resolve(dir);
  const resolved = path.resolve(base, file);
  if (resolved === base || !isWithin(base, resolved)) return null;

  const importsRoot = path.resolve(IMPORTS);
  const relativeDir = path.relative(importsRoot, base);
  const isClone = Boolean(relativeDir && isWithin(importsRoot, base) && relativeDir.split(path.sep).length === 1 && IMPORT_ID.test(relativeDir));
  if (isClone) {
    const id = relativeDir;
    const meta = await importMeta(id);
    if (!meta || meta.owner !== owner || Date.parse(meta.expiresAt) < Date.now()) return null;
    const realImports = await fs.realpath(importsRoot).catch(() => null);
    const realBase = await fs.realpath(base).catch(() => null);
    if (realImports && realBase && !isWithin(realImports, realBase)) return null;
    if (!(await fs.access(resolved).then(() => true).catch(() => false))) {
      if (!(await rehydrateImport(id, base, owner))) return null;
    }
  }

  try {
    const realBase = await fs.realpath(base);
    const realFile = await fs.realpath(resolved);
    if (!isWithin(realBase, realFile)) return null;
    const stat = await fs.stat(realFile);
    if (!stat.isFile() || stat.size > 4 * 1024 * 1024) return null;
    const data = await fs.readFile(realFile);
    return imageType.signature(data) ? { data, mime: imageType.mime } : null;
  } catch {
    return null;
  }
}
