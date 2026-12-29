import crypto from "node:crypto";
import fs from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { Sandbox } from "@vercel/sandbox";
import { isManagedProcessRunning, killManagedTree, runArgv, startDetached, type DetachedProcess } from "./shell";
import { sandboxCreateBlocked } from "./guard";
import { PROJECT_PREVIEW_PROXY } from "./projectPreviewProxy";

export type PreviewFile = { path: string; content: string };
type PreviewPackage = {
  scripts?: Record<string, unknown>;
  dependencies?: Record<string, unknown>;
  devDependencies?: Record<string, unknown>;
  optionalDependencies?: Record<string, unknown>;
};
export type PreparedPreview = { files: PreviewFile[]; packageJson: PreviewPackage; packageHash: string };

const MAX_FILES = 100;
const MAX_SOURCE_BYTES = 1_500_000;
const PREVIEW_LIFETIME_MS = 15 * 60 * 1000;
const INSTALL_TIMEOUT_MS = 180_000;
const PROJECT_DIR = "/home/ubuntu/work";
const LOCAL_ROOT = path.join(os.tmpdir(), "sdex-project-previews");
const LOCAL = !process.env.VERCEL;

type LocalRun = {
  server: DetachedProcess;
  proxy: DetachedProcess;
  port: number;
  dir: string;
  files: string[];
  packageHash: string;
  expiresAt: number;
  expires: ReturnType<typeof setTimeout>;
};
const localRuns = new Map<string, LocalRun>();

type PreviewMeta = { files: string[]; packageHash: string; server?: DetachedProcess; proxy?: DetachedProcess; expiresAt?: number; commandId?: string; proxyCommandId?: string };
const previewQueues = new Map<string, Promise<unknown>>();

/** Serialize requests for one preview so overlapping starts cannot orphan a process. */
async function inPreviewQueue<T>(id: string, action: () => Promise<T>): Promise<T> {
  const previous = previewQueues.get(id) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(action);
  previewQueues.set(id, next);
  try { return await next; } finally { if (previewQueues.get(id) === next) previewQueues.delete(id); }
}

function editorOrigin(req: Request): string {
  const value = req.headers.get("origin") || new URL(req.url).origin;
  try {
    const url = new URL(value);
    if ((url.protocol === "http:" || url.protocol === "https:") && url.origin === value) return value;
  } catch { /* reject invalid origins */ }
  throw new ProjectPreviewError("The requesting editor origin is invalid.", 400);
}

export class ProjectPreviewError extends Error {
  status: number;
  logs?: string;
  constructor(message: string, status = 500, logs?: string) {
    super(message);
    this.name = "ProjectPreviewError";
    this.status = status;
    this.logs = logs;
  }
}

function validId(id: string): boolean {
  return /^[a-f0-9]{32}$/.test(id);
}

function validRelativePath(filePath: string): boolean {
  if (!filePath || filePath.length > 180 || filePath.startsWith("/") || filePath.includes("\\") || /[\u0000-\u001f]/.test(filePath)) return false;
  const parts = filePath.split("/");
  if (parts.some((part) => !part || part === "." || part === ".." || !/^[A-Za-z0-9._-]+$/.test(part))) return false;
  if (parts.some((part) => [".git", "node_modules", ".next"].includes(part.toLowerCase()))) return false;
  if (filePath === ".sdex-preview-meta.json") return false;
  return true;
}

export function prepareProjectPreviewFiles(input: unknown): PreparedPreview {
  if (!Array.isArray(input) || input.length < 1 || input.length > MAX_FILES) {
    throw new ProjectPreviewError(`The source preview accepts 1–${MAX_FILES} text files.`, 400);
  }
  const files: PreviewFile[] = [];
  const paths = new Set<string>();
  let bytes = 0;
  for (const item of input) {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new ProjectPreviewError("A source file has an invalid format.", 400);
    const row = item as { path?: unknown; content?: unknown };
    if (typeof row.path !== "string" || !validRelativePath(row.path)) throw new ProjectPreviewError("A source file path is invalid or leaves the project folder.", 400);
    if (typeof row.content !== "string") throw new ProjectPreviewError("All preview files must be text.", 400);
    if (paths.has(row.path)) throw new ProjectPreviewError("The source file list contains duplicate paths.", 400);
    if (Buffer.byteLength(row.content, "utf8") > 512_000) throw new ProjectPreviewError(`The source file ${row.path} is too large.`, 413);
    paths.add(row.path);
    bytes += Buffer.byteLength(row.content, "utf8");
    files.push({ path: row.path, content: row.content });
  }
  if (bytes > MAX_SOURCE_BYTES) throw new ProjectPreviewError("The source project is too large for a live preview (1.5 MB maximum).", 413);

  const packageFile = files.find((file) => file.path === "package.json");
  if (!packageFile) throw new ProjectPreviewError("The project needs a package.json file to run a source preview.", 400);
  let packageJson: PreviewPackage;
  try {
    packageJson = JSON.parse(packageFile.content) as PreviewPackage;
  } catch {
    throw new ProjectPreviewError("package.json is not valid JSON.", 400);
  }
  if (!packageJson || typeof packageJson !== "object" || Array.isArray(packageJson)) throw new ProjectPreviewError("package.json must be a JSON object.", 400);
  const dev = packageJson.scripts?.dev;
  if (typeof dev !== "string" || !dev.trim() || dev.length > 300) throw new ProjectPreviewError("Add a short scripts.dev command to package.json before running the project.", 400);
  const dependencyCount = [packageJson.dependencies, packageJson.devDependencies, packageJson.optionalDependencies]
    .reduce((count, group) => count + (group && typeof group === "object" ? Object.keys(group).length : 0), 0);
  if (dependencyCount > 120) throw new ProjectPreviewError("The project declares too many package dependencies for a live preview.", 400);
  return {
    files,
    packageJson,
    packageHash: crypto.createHash("sha256").update(packageFile.content).digest("hex"),
  };
}

function isNextProject(pkg: PreviewPackage): boolean {
  return Boolean(pkg.dependencies?.next || pkg.devDependencies?.next || /\bnext\s+dev\b/.test(String(pkg.scripts?.dev ?? "")));
}

function pathUnder(root: string, relative: string): string {
  const full = path.resolve(root, ...relative.split("/"));
  if (!full.startsWith(`${path.resolve(root)}${path.sep}`)) throw new ProjectPreviewError("A source file path leaves the project folder.", 400);
  return full;
}

async function freePort(): Promise<number> {
  return await new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("Could not find a local preview port."));
        return;
      }
      const port = address.port;
      server.close((error) => error ? reject(error) : resolve(port));
    });
  });
}

async function waitForReady(url: string, maxMs = 35_000, stillAlive: () => boolean = () => true): Promise<boolean> {
  const until = Date.now() + maxMs;
  while (Date.now() < until) {
    if (!stillAlive()) return false;
    try {
      const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(2000) });
      if (response.status >= 200 && response.status < 400) return true;
    } catch {
      // The dev server may still be compiling its first page.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return false;
}

function localIdDir(id: string): string {
  if (!validId(id)) throw new ProjectPreviewError("Invalid preview session.", 400);
  return path.join(LOCAL_ROOT, id);
}

async function readLocalMeta(dir: string): Promise<PreviewMeta | null> {
  try {
    const raw = await fs.readFile(path.join(dir, ".sdex-preview-meta.json"), "utf8");
    const parsed = JSON.parse(raw) as PreviewMeta;
    return Array.isArray(parsed.files) && typeof parsed.packageHash === "string" ? parsed : null;
  } catch {
    return null;
  }
}

function metaProcess(value: unknown): value is DetachedProcess {
  if (!value || typeof value !== "object") return false;
  const process = value as Partial<DetachedProcess>;
  return Number.isSafeInteger(process.pid) && (process.pid ?? 0) > 0 && (typeof process.startToken === "string" || process.startToken === null);
}

function processIsAlive(process: DetachedProcess | undefined, dir: string): boolean {
  return Boolean(process && isManagedProcessRunning(process, dir));
}

async function terminateLocalProcesses(meta: PreviewMeta | null, dir: string): Promise<void> {
  if (!meta) return;
  if (metaProcess(meta.server)) killManagedTree(meta.server, dir);
  if (metaProcess(meta.proxy)) killManagedTree(meta.proxy, dir);
  const until = Date.now() + 1500;
  while (Date.now() < until && (processIsAlive(meta.server, dir) || processIsAlive(meta.proxy, dir))) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

async function stopLocal(id: string): Promise<boolean> {
  const state = localRuns.get(id);
  const dir = state?.dir ?? localIdDir(id);
  if (state) clearTimeout(state.expires);
  localRuns.delete(id);
  const meta = state
    ? { files: state.files, packageHash: state.packageHash, server: state.server, proxy: state.proxy, expiresAt: state.expiresAt }
    : await readLocalMeta(dir);
  const exists = await fs.stat(dir).then(() => true, () => false);
  if (!state && !meta && !exists) return false;
  await terminateLocalProcesses(meta, dir);
  await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined);
  return true;
}

async function stopLocalProcessesOnly(id: string): Promise<{ stopped: boolean; meta: PreviewMeta | null; dir: string }> {
  const state = localRuns.get(id);
  const dir = state?.dir ?? localIdDir(id);
  if (state) clearTimeout(state.expires);
  localRuns.delete(id);
  const meta = state
    ? { files: state.files, packageHash: state.packageHash, server: state.server, proxy: state.proxy, expiresAt: state.expiresAt }
    : await readLocalMeta(dir);
  const exists = await fs.stat(dir).then(() => true, () => false);
  if (!state && !meta && !exists) return { stopped: false, meta: null, dir };
  await terminateLocalProcesses(meta, dir);
  return { stopped: true, meta, dir };
}

const STALE_INSTALL_AGE_MS = 5 * 60 * 1000;
const PREVIEW_SWEEP_INTERVAL_MS = 30 * 1000;

/** Clean expired/dead runs and abandoned install folders, including after a server restart or HMR. */
export async function sweepLocalProjectPreviews(): Promise<void> {
  if (!LOCAL) return;
  const now = Date.now();
  const entries = await fs.readdir(LOCAL_ROOT, { withFileTypes: true }).catch(() => []);

  for (const entry of entries) {
    if (!entry.isDirectory() || !/^[a-f0-9]{32}$/.test(entry.name)) continue;
    const id = entry.name;
    const dir = localIdDir(id);
    const state = localRuns.get(id);
    const meta = await readLocalMeta(dir);
    if (state) {
      if (state.expiresAt <= now || !processIsAlive(state.server, dir) || !processIsAlive(state.proxy, dir)) await stopLocal(id);
      continue;
    }
    if (meta?.expiresAt !== undefined && meta.expiresAt <= now) {
      await stopLocal(id);
      continue;
    }
    if (meta && metaProcess(meta.server) && metaProcess(meta.proxy)) {
      if (!processIsAlive(meta.server, dir) || !processIsAlive(meta.proxy, dir)) await stopLocal(id);
      continue;
    }
    if (meta) {
      await stopLocal(id);
      continue;
    }
    const stats = await fs.stat(dir).catch(() => null);
    if (stats && now - stats.mtimeMs > STALE_INSTALL_AGE_MS) await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}

type PreviewSweeperRegistry = { timer?: ReturnType<typeof setInterval>; run?: () => void };
const previewSweeperKey = Symbol.for("sdex-studio.project-preview-sweeper");
const sweeperRegistry = (Reflect.get(globalThis, previewSweeperKey) as PreviewSweeperRegistry | undefined) ?? {};
sweeperRegistry.run = () => { void sweepLocalProjectPreviews(); };
if (!sweeperRegistry.timer) {
  sweeperRegistry.timer = setInterval(() => sweeperRegistry.run?.(), PREVIEW_SWEEP_INTERVAL_MS);
  sweeperRegistry.timer.unref?.();
}
Reflect.set(globalThis, previewSweeperKey, sweeperRegistry);
void sweepLocalProjectPreviews();

async function startLocal(id: string, prepared: PreparedPreview, origin: string, bridgeOrigin?: string): Promise<{ url: string; runtime: "local" }> {
  const dir = localIdDir(id);
  await fs.mkdir(LOCAL_ROOT, { recursive: true });
  await sweepLocalProjectPreviews();
  const prior = await stopLocalProcessesOnly(id);
  const oldMeta = prior.meta;
  if (oldMeta) {
    const nextPaths = new Set(prepared.files.map((file) => file.path));
    for (const oldPath of oldMeta.files) {
      if (validRelativePath(oldPath) && !nextPaths.has(oldPath)) await fs.rm(pathUnder(dir, oldPath), { force: true }).catch(() => undefined);
    }
  }
  await fs.mkdir(dir, { recursive: true });
  let server: DetachedProcess | null = null;
  let proxy: DetachedProcess | null = null;
  let registered = false;
  const files = prepared.files.map((file) => file.path);
  const logFile = path.join(dir, ".sdex-preview.log");
  try {
    for (const file of prepared.files) {
      const target = pathUnder(dir, file.path);
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, file.content, "utf8");
    }

    const modulesPath = path.join(dir, "node_modules");
    const hasModules = await fs.stat(modulesPath).then((stat) => stat.isDirectory(), () => false);
    if (!hasModules || oldMeta?.packageHash !== prepared.packageHash) {
      const install = await runArgv(["npm", "install", "--no-audit", "--no-fund"], {
        cwd: dir,
        timeoutMs: INSTALL_TIMEOUT_MS,
        env: { CI: "1", NEXT_TELEMETRY_DISABLED: "1", NODE_ENV: "development" },
      });
      if (install.exitCode !== 0) throw new ProjectPreviewError("Dependency installation failed. Check package.json and try again.", 422, `${install.stdout}\n${install.stderr}`.trim().slice(-6000));
    }

    const port = await freePort();
    let proxyPort = await freePort();
    while (proxyPort === port) proxyPort = await freePort();
    const args = isNextProject(prepared.packageJson)
      ? ["run", "dev", "--", "--hostname", "127.0.0.1", "--port", String(port)]
      : ["run", "dev", "--", "--host", "127.0.0.1", "--port", String(port)];
    server = startDetached(["npm", ...args], {
      cwd: dir,
      logFile,
      env: { PORT: String(port), HOST: "127.0.0.1", NODE_ENV: "development", NEXT_TELEMETRY_DISABLED: "1" },
    });
    proxy = startDetached([process.execPath, "-e", PROJECT_PREVIEW_PROXY, String(proxyPort), String(port), origin, "127.0.0.1", bridgeOrigin ?? ""], {
      cwd: dir,
      logFile,
    });
    const expiresAt = Date.now() + PREVIEW_LIFETIME_MS;
    const meta: PreviewMeta = { files, packageHash: prepared.packageHash, server, proxy, expiresAt };
    await fs.writeFile(path.join(dir, ".sdex-preview-meta.json"), JSON.stringify(meta), "utf8");
    const state: LocalRun = { server, proxy, port: proxyPort, dir, files, packageHash: prepared.packageHash, expiresAt, expires: setTimeout(() => { void stopProjectPreview(id); }, PREVIEW_LIFETIME_MS) };
    state.expires.unref?.();
    localRuns.set(id, state);
    registered = true;

    const url = `http://127.0.0.1:${proxyPort}`;
    const ready = await waitForReady(url, 35_000, () => processIsAlive(server ?? undefined, dir) && processIsAlive(proxy ?? undefined, dir));
    if (!ready) {
      const logs = await fs.readFile(logFile, "utf8").then((value) => value.slice(-6000), () => "");
      throw new ProjectPreviewError("The project server did not become ready. Check its code and scripts.dev, then try again.", 422, logs);
    }
    return { url, runtime: "local" };
  } catch (error) {
    if (registered) await stopLocal(id);
    else {
      if (server) killManagedTree(server, dir);
      if (proxy) killManagedTree(proxy, dir);
      await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
    throw error;
  }
}

function sandboxAuth() {
  return { token: process.env.VERCEL_TOKEN, teamId: process.env.VERCEL_TEAM_ID, projectId: process.env.VERCEL_PROJECT_ID };
}

function sandboxName(id: string): string {
  return `sdexp-${crypto.createHash("sha256").update(id).digest("hex").slice(0, 24)}`;
}

async function getSandbox(id: string, req: Request): Promise<Sandbox> {
  const auth = sandboxAuth();
  const name = sandboxName(id);
  try {
    const existing = await Sandbox.get({ name, ...auth });
    if (existing.status !== "stopped") return existing;
  } catch {
    // No live sandbox for this browser session; create one below.
  }
  if (sandboxCreateBlocked(req)) throw new ProjectPreviewError("The temporary preview limit was reached. Wait before starting another hosted preview.", 429);
  return await Sandbox.create({ name, ...auth, timeout: PREVIEW_LIFETIME_MS, ports: [3000] });
}

async function readSandboxMeta(sb: Sandbox): Promise<PreviewMeta | null> {
  try {
    const raw = await sb.fs.readFile(`${PROJECT_DIR}/.sdex-preview-meta.json`, "utf8");
    const parsed = JSON.parse(raw) as PreviewMeta;
    return Array.isArray(parsed.files) && typeof parsed.packageHash === "string" ? parsed : null;
  } catch {
    return null;
  }
}

async function startHosted(id: string, prepared: PreparedPreview, req: Request, origin: string): Promise<{ url: string; runtime: "isolated" }> {
  const sb = await getSandbox(id, req);
  const oldMeta = await readSandboxMeta(sb);
  if (oldMeta?.commandId) {
    try { await (await sb.getCommand(oldMeta.commandId)).kill(); } catch { /* old preview server already exited */ }
  }
  if (oldMeta?.proxyCommandId) {
    try { await (await sb.getCommand(oldMeta.proxyCommandId)).kill(); } catch { /* old proxy already exited */ }
  }
  const remove = await sb.runCommand("rm", ["-rf", PROJECT_DIR], { timeoutMs: 20_000 });
  if (remove.exitCode !== 0) throw new ProjectPreviewError("Could not prepare the temporary source-preview workspace.", 502);
  await sb.fs.mkdir(PROJECT_DIR, { recursive: true });
  for (const file of prepared.files) {
    const absolute = path.posix.join(PROJECT_DIR, file.path);
    await sb.fs.mkdir(path.posix.dirname(absolute), { recursive: true });
    await sb.fs.writeFile(absolute, file.content, "utf8");
  }

  const install = await sb.runCommand({ cmd: "npm", args: ["install", "--no-audit", "--no-fund"], cwd: PROJECT_DIR, env: { NODE_ENV: "development", CI: "1" }, timeoutMs: INSTALL_TIMEOUT_MS });
  const installOutput = `${await install.stdout()}\n${await install.stderr()}`.trim();
  if (install.exitCode !== 0) throw new ProjectPreviewError("Dependency installation failed. Check package.json and try again.", 422, installOutput.slice(-6000));

  const args = isNextProject(prepared.packageJson)
    ? ["run", "dev", "--", "--hostname", "127.0.0.1", "--port", "3001"]
    : ["run", "dev", "--", "--host", "127.0.0.1", "--port", "3001"];
  const command = await sb.runCommand({ cmd: "npm", args, cwd: PROJECT_DIR, env: { PORT: "3001", HOST: "127.0.0.1", NODE_ENV: "development", NEXT_TELEMETRY_DISABLED: "1" }, detached: true, timeoutMs: PREVIEW_LIFETIME_MS });
  const proxy = await sb.runCommand({ cmd: "node", args: ["-e", PROJECT_PREVIEW_PROXY, "3000", "3001", origin, "0.0.0.0"], cwd: PROJECT_DIR, detached: true, timeoutMs: PREVIEW_LIFETIME_MS });
  const meta: PreviewMeta = { files: prepared.files.map((file) => file.path), packageHash: prepared.packageHash, commandId: command.cmdId, proxyCommandId: proxy.cmdId };
  await sb.fs.writeFile(`${PROJECT_DIR}/.sdex-preview-meta.json`, JSON.stringify(meta), "utf8");
  const url = sb.domain(3000);
  if (!await waitForReady(url, 45_000)) {
    const logs = await command.output("both").catch(() => "");
    try { await command.kill(); } catch { /* expired */ }
    try { await proxy.kill(); } catch { /* expired */ }
    throw new ProjectPreviewError("The project server did not become ready. Check its code and scripts.dev, then try again.", 422, logs.slice(-6000));
  }
  return { url, runtime: "isolated" };
}

/**
 * `bridge` asks the proxy to add the click bridge to the page it serves: a linked project's preview has
 * to be able to say which element a click landed on. It is local only, and not because the hosted proxy
 * could not carry the same script - it could. It is local only because a hosted preview has no access to
 * the person's folder at all: the files it runs are the generated export, which carries no ids, so a
 * click there could only ever report an id that maps to nothing. The editor says that in its chrome
 * instead (see linkedPreviewState), rather than offering a click that cannot work.
 */
export async function startProjectPreview(id: string, input: unknown, req: Request, options: { bridge?: boolean } = {}): Promise<{ url: string; runtime: "local" | "isolated" }> {
  if (!validId(id)) throw new ProjectPreviewError("Invalid preview session.", 400);
  const prepared = prepareProjectPreviewFiles(input);
  const origin = editorOrigin(req);
  const bridgeOrigin = options.bridge && LOCAL ? origin : "";
  return inPreviewQueue<{ url: string; runtime: "local" | "isolated" }>(id, () => LOCAL ? startLocal(id, prepared, origin, bridgeOrigin) : startHosted(id, prepared, req, origin));
}

export async function stopProjectPreview(id: string): Promise<{ stopped: boolean }> {
  if (!validId(id)) throw new ProjectPreviewError("Invalid preview session.", 400);
  return inPreviewQueue(id, async () => {
    if (LOCAL) return { stopped: await stopLocal(id) };
    try {
      const sb = await Sandbox.get({ name: sandboxName(id), ...sandboxAuth() });
      if (sb.status === "stopped") return { stopped: false };
      await sb.stop();
      return { stopped: true };
    } catch {
      return { stopped: false };
    }
  });
}
