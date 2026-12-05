import crypto from "node:crypto";
import type { Dirent } from "node:fs";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describeHost, hostShell, killTree, markReviewed, runShell, safeJoin, startDetached } from "./shell";
import { put, get, storageOn } from "@/lib/server/storage";
import { Sandbox } from "@vercel/sandbox";

/**
 * Agent machines: one real Linux sandbox per workspace, with a durable record.
 *
 * The platform is the hands and the eyes. A person or an outside agent gets a workspace,
 * runs real commands in it, writes and reads real files, starts a real server, and watches
 * the result. Nothing here is simulated: every transcript line is what the machine printed.
 */

export type Step = {
  t: string;
  kind: "create" | "exec" | "write" | "read" | "list" | "serve" | "stop" | "error";
  label: string;
  cmd?: string;
  cwd?: string;
  exitCode?: number;
  ms?: number;
  out?: string;
  files?: string[];
};

export type Machine = {
  id: string;
  name: string;
  keyHash: string;
  sandboxName: string;
  dir: string;
  createdAt: string;
  updatedAt: string;
  lastSandboxId?: string;
  previewPort?: number;
  previewUrl?: string;
  steps: Step[];
};

const BLOB_ON = storageOn;
const FILE = path.join(process.env.VERCEL ? "/tmp" : process.cwd(), ".forge-data", "machines.json");
/** A workspace on the deployed app is a Linux sandbox; on a machine of its own it is a folder there. */
const LOCAL = !process.env.VERCEL;
const CLOUD_DIR = "/home/ubuntu/work";

/**
 * Where a local workspace lives. Short on purpose: Windows still caps a path at 260 characters unless
 * it is opted out of, and node_modules under a long user path hits that.
 */
function localDir(id: string): string {
  const base = process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "SDEX Studio", "work") : path.join(os.homedir(), ".sdex-studio", "work");
  return path.join(base, id);
}
const MAX_STEPS = 400;
const OUT_CAP = 24000;

type Db = { machines: Record<string, Machine> };

function load(): Db {
  try {
    return JSON.parse(fs.readFileSync(FILE, "utf8")) as Db;
  } catch {
    return { machines: {} };
  }
}
function save(db: Db): void {
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(db));
  } catch {
    /* ephemeral disk: the blob copy is the durable one */
  }
}
const seen = new Map<string, number>();

export async function hydrateMachine(id: string): Promise<void> {
  if (!BLOB_ON || !/^m_[A-Za-z0-9_-]{4,40}$/.test(id)) return;
  const now = Date.now();
  if (now - (seen.get(id) ?? 0) < 500) return;
  try {
    const r = await get(`machines/${id}.json`, { access: "private", useCache: false });
    seen.set(id, now);
    if (!r || r.statusCode !== 200) return;
    const m = JSON.parse(await new Response(r.stream).text()) as Machine;
    const db = load();
    db.machines[id] = m;
    save(db);
  } catch {
    /* blob unreachable: fall back to the local copy */
  }
}

export function persistMachine(m: Machine): void {
  m.updatedAt = new Date().toISOString();
  const db = load();
  db.machines[m.id] = m;
  save(db);
  if (BLOB_ON) {
    void put(`machines/${m.id}.json`, JSON.stringify(m), { access: "private", allowOverwrite: true, addRandomSuffix: false }).catch(() => undefined);
  }
}

export function getMachine(id: string): Machine | null {
  return load().machines[id] ?? null;
}
export function listMachines(): Machine[] {
  return Object.values(load().machines).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

const hash = (s: string) => crypto.createHash("sha256").update(s).digest("hex");
export const newMachineId = () => `m_${crypto.randomBytes(8).toString("base64url")}`;
export const newMachineKey = () => `mkey_${crypto.randomBytes(24).toString("base64url")}`;

/** A hard ceiling on machine records. Each one can hold a real sandbox, so this is the storage
 *  and spend backstop behind the hourly creation budgets in guard.ts. */
const MAX_MACHINES = Math.max(50, Number(process.env.MAX_MACHINES ?? 2000));

export function createMachineRecord(name: string): { machine: Machine; key: string } {
  if (Object.keys(load().machines).length >= MAX_MACHINES) throw new Error("workspace store full, try again later");
  const key = newMachineKey();
  const id = newMachineId();
  const now = new Date().toISOString();
  const machine: Machine = {
    id,
    name: name.trim().slice(0, 80) || "Untitled workspace",
    keyHash: hash(key),
    sandboxName: `sdex-${id.slice(2, 12)}`,
    dir: LOCAL ? localDir(id) : CLOUD_DIR,
    createdAt: now,
    updatedAt: now,
    steps: [],
  };
  persistMachine(machine);
  return { machine, key };
}

/** Constant-time comparison of two hashes: === leaks length and prefix timing. */
function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(String(a ?? ""), "utf8");
  const y = Buffer.from(String(b ?? ""), "utf8");
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function authorizeMachine(id: string, header: string | null, query: string | null): Machine | null {
  const m = getMachine(id);
  if (!m) return null;
  const raw = header?.startsWith("Bearer ") ? header.slice(7).trim() : query?.trim() ?? "";
  if (!raw) return null;
  return sameHash(hash(raw), m.keyHash) ? m : null;
}

function sbAuth() {
  return {
    token: process.env.VERCEL_TOKEN,
    teamId: process.env.VERCEL_TEAM_ID,
    projectId: process.env.VERCEL_PROJECT_ID,
  };
}

function log(m: Machine, step: Omit<Step, "t">): void {
  m.steps.push({ t: new Date().toISOString(), ...step });
  if (m.steps.length > MAX_STEPS) m.steps = m.steps.slice(-MAX_STEPS);
}

/** Resume this workspace's sandbox, or start a fresh one when it has expired. */
export async function machineSandbox(m: Machine): Promise<Sandbox> {
  const auth = sbAuth();
  try {
    const sb = await Sandbox.get({ name: m.sandboxName, ...auth });
    if (sb && sb.status !== "stopped") {
      m.lastSandboxId = sb.name;
      return sb;
    }
  } catch {
    /* not resumable: create below */
  }
  const sb = await Sandbox.create({
    name: m.sandboxName,
    ...auth,
    timeout: 45 * 60 * 1000,
    ports: [3000, 5173, 8080],
  });
  m.lastSandboxId = sb.name;
  await sb.runCommand({ cmd: "bash", args: ["-lc", `mkdir -p ${m.dir}`] });
  log(m, { kind: "create", label: `sandbox ${sb.name} ready` });
  persistMachine(m);
  return sb;
}

const cap = (s: string) => (s.length > OUT_CAP ? `${s.slice(0, OUT_CAP)}\n… (${s.length - OUT_CAP} more characters)` : s);

export type ExecResult = { exitCode: number; stdout: string; stderr: string; ms: number };

/** Run one real shell command in the workspace. */
export async function exec(m: Machine, cmd: string, opts: { cwd?: string; timeoutMs?: number } = {}): Promise<ExecResult> {
  if (LOCAL) {
    const cwd = opts.cwd ? inside(m.dir, opts.cwd) : m.dir;
    await fsp.mkdir(cwd, { recursive: true });
    // Every caller of exec is an authenticated route (install token or workspace key) or a fixed string.
    const r = await runShell(markReviewed(cmd, "machine.exec"), { cwd, timeoutMs: opts.timeoutMs ?? 120000 });
    log(m, { kind: "exec", label: cmd.slice(0, 200), cmd, cwd, exitCode: r.exitCode, ms: r.ms, out: (r.stdout + (r.stderr ? `\n[stderr]\n${r.stderr}` : "")).slice(0, 4000) });
    persistMachine(m);
    return r;
  }
  const sb = await machineSandbox(m);
  const cwd = opts.cwd ?? m.dir;
  const started = Date.now();
  const r = await sb.runCommand({ cmd: "bash", args: ["-lc", cmd], cwd });
  const stdout = cap(typeof r.stdout === "function" ? await r.stdout() : String(r.stdout ?? ""));
  const stderr = cap(typeof r.stderr === "function" ? await r.stderr() : String(r.stderr ?? ""));
  const ms = Date.now() - started;
  log(m, { kind: "exec", label: cmd.slice(0, 200), cmd, cwd, exitCode: r.exitCode, ms, out: (stdout + (stderr ? `\n[stderr]\n${stderr}` : "")).slice(0, 4000) });
  persistMachine(m);
  return { exitCode: r.exitCode ?? 0, stdout, stderr, ms };
}

/**
 * Resolve a caller-supplied path inside the workspace. Anything that climbs out of m.dir
 * ("../..") is refused: an environment's agent token is scoped to its own workspace, and the
 * file tools must not be a way around that.
 */
function inside(dir: string, rel: string): string {
  return safeJoin(dir, rel);
}

export async function writeFiles(m: Machine, files: { path: string; content: string }[]): Promise<{ written: string[] }> {
  const clean = files.filter((f) => f && typeof f.path === "string" && f.path.trim()).map((f) => ({ path: inside(m.dir, f.path), content: String(f.content ?? "") }));
  if (!clean.length) return { written: [] };
  if (LOCAL) {
    for (const f of clean) {
      await fsp.mkdir(path.dirname(f.path), { recursive: true });
      await fsp.writeFile(f.path, f.content, "utf8");
    }
    const names = clean.map((f) => path.relative(m.dir, f.path).split(path.sep).join("/"));
    log(m, { kind: "write", label: names.join(", ").slice(0, 200), files: names });
    persistMachine(m);
    return { written: names };
  }
  const sb = await machineSandbox(m);
  for (const f of clean) await sb.fs.writeFile(f.path, f.content, "utf8");
  const names = clean.map((f) => f.path.slice(m.dir.length + 1));
  log(m, { kind: "write", label: names.join(", ").slice(0, 200), files: names });
  persistMachine(m);
  return { written: names };
}

export async function readFile(m: Machine, rel: string): Promise<{ path: string; content: string }> {
  const abs = inside(m.dir, rel);
  if (LOCAL) {
    const content = await fsp.readFile(abs, "utf8");
    log(m, { kind: "read", label: rel });
    persistMachine(m);
    return { path: rel, content };
  }
  const sb = await machineSandbox(m);
  const content = await sb.fs.readFile(abs, "utf8");
  log(m, { kind: "read", label: rel });
  persistMachine(m);
  return { path: rel, content: typeof content === "string" ? content : String(content) };
}

export async function listFiles(m: Machine, rel = "."): Promise<{ entries: { name: string; type: string; size?: number }[] }> {
  const abs = inside(m.dir, rel);
  if (LOCAL) {
    // Two levels, read by Node rather than by find: Windows has no find with these flags.
    const entries: { name: string; type: string; size?: number }[] = [];
    const walk = async (dir: string, depth: number, prefix: string) => {
      if (entries.length >= 200) return;
      let rows: Dirent[];
      try {
        rows = await fsp.readdir(dir, { withFileTypes: true, encoding: "utf8" });
      } catch {
        return;
      }
      for (const row of rows) {
        if (entries.length >= 200) return;
        if (row.name === "node_modules" || row.name === ".git") continue;
        const full = path.join(dir, row.name);
        const name = prefix ? `${prefix}/${row.name}` : row.name;
        if (row.isDirectory()) {
          entries.push({ name, type: "dir" });
          if (depth < 2) await walk(full, depth + 1, name);
        } else {
          const size = await fsp.stat(full).then((st) => st.size, () => 0);
          entries.push({ name, type: "file", size });
        }
      }
    };
    await walk(abs, 1, "");
    log(m, { kind: "list", label: rel, files: entries.slice(0, 40).map((e) => e.name) });
    persistMachine(m);
    return { entries };
  }
  const sb = await machineSandbox(m);
  const out = await exec(m, `find ${JSON.stringify(abs)} -maxdepth 2 -not -path '*/node_modules*' -not -path '*/.git/*' -printf '%y %s %P\\n' 2>/dev/null | head -200`);
  const entries = out.stdout
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [type, size, ...rest] = line.split(" ");
      return { name: rest.join(" "), type: type === "d" ? "dir" : "file", size: Number(size) || 0 };
    })
    .filter((e) => e.name);
  return { entries };
}

/** Start the workspace's own server and return its public URL. */
const running = new Map<string, number>();

/** A server on the user's own machine: started once, probed, and killed as a tree when it is replaced. */
async function serveLocal(m: Machine, port: number, cmd?: string): Promise<{ url: string; log: string; http: number }> {
  await fsp.mkdir(m.dir, { recursive: true });
  const previous = running.get(m.id);
  if (previous) killTree(previous);
  const logFile = path.join(process.env.VERCEL ? "/tmp" : process.cwd(), ".forge-data", `machine-${m.id}.log`);
  await fsp.mkdir(path.dirname(logFile), { recursive: true });
  const hasPackage = await fsp.access(path.join(m.dir, "package.json")).then(() => true, () => false);
  const shell = hostShell();
  const argv = cmd ? [shell.program, ...shell.args(cmd)] : hasPackage ? ["npm", "run", "dev", "--", "--port", String(port)] : [process.platform === "win32" ? "python" : "python3", "-m", "http.server", String(port)];
  // PORT as well as --port: a dev server that reads the environment (Next, Vite) takes it, and one
  // that reads flags takes the argument.
  const { pid } = startDetached(argv, { cwd: m.dir, logFile, env: { PORT: String(port) } });
  running.set(m.id, pid);
  const url = `http://127.0.0.1:${port}`;
  let http = 0;
  for (let attempt = 0; attempt < 30; attempt++) {
    await new Promise((r) => setTimeout(r, 500));
    http = await probe(url);
    if (http >= 200 && http < 500) break;
  }
  m.previewPort = port;
  m.previewUrl = url;
  log(m, { kind: "serve", label: `port ${port} → ${url}`, out: `http ${http}` });
  persistMachine(m);
  const tail = await fsp.readFile(logFile, "utf8").then((text) => text.split("\n").slice(-30).join("\n"), () => "");
  return { url, log: tail, http };
}

async function probe(url: string): Promise<number> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000), redirect: "manual" });
    return res.status;
  } catch {
    return 0;
  }
}

export async function serve(m: Machine, port = 3000, cmd?: string): Promise<{ url: string; log: string; http?: number }> {
  if (LOCAL) return serveLocal(m, port, cmd);
  const sb = await machineSandbox(m);
  const start = cmd ?? `if [ -f package.json ]; then (npm run dev -- --host 0.0.0.0 --port ${port} > /tmp/server.log 2>&1 &) ; else (python3 -m http.server ${port} > /tmp/server.log 2>&1 &) ; fi`;
  await sb.runCommand({ cmd: "bash", args: ["-lc", `cd ${m.dir} && ${start}`] });
  await new Promise((r) => setTimeout(r, 2500));
  const probe = await exec(m, `curl -s -o /dev/null -w '%{http_code}' -m 5 http://127.0.0.1:${port}/ || true`);
  const url = sb.domain(port);
  m.previewPort = port;
  m.previewUrl = url;
  log(m, { kind: "serve", label: `port ${port} → ${url}`, out: `http ${probe.stdout.trim()}` });
  persistMachine(m);
  const tail = await exec(m, "tail -30 /tmp/server.log 2>/dev/null || true");
  return { url, log: tail.stdout };
}

/** Teardown: stop the workspace's server and forget its pid. A dev server that outlives its stop holds the port. */
export function stopMachine(m: Machine): { stopped: boolean } {
  const pid = running.get(m.id);
  if (!pid) return { stopped: false };
  killTree(pid);
  running.delete(m.id);
  log(m, { kind: "stop", label: `stopped pid ${pid}` });
  persistMachine(m);
  return { stopped: true };
}

export async function previewFor(m: Machine): Promise<{ url: string | null }> {
  if (LOCAL) return { url: m.previewUrl ?? null };
  try {
    const sb = await machineSandbox(m);
    const port = m.previewPort ?? 3000;
    const url = sb.domain(port);
    m.previewUrl = url;
    persistMachine(m);
    return { url };
  } catch {
    return { url: m.previewUrl ?? null };
  }
}
