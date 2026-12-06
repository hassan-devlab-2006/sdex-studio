import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { put, get, del, list, storageOn } from "@/lib/server/storage";
import { MAX_PROJECTS, idleProjectIds } from "./limits";
import { after } from "next/server";
import type { ForgeNode } from "@/lib/ast/types";
import { dataRoot } from "./dataDir";

/**
 * Server-side store for projects that have an API connection.
 * One JSON file on the server's disk. Keys and tokens are stored only as scrypt hashes.
 */
export type Cred = { salt: string; hash: string };
export type Hist = { rev: number; at: string; ast: ForgeNode };
export type ApiProject = {
  id: string; name: string; ast: ForgeNode; key: Cred; sync: Cred; rev: number; updatedAt: string; createdAt: string; lastUsed?: string;
  /** Hashed client that created the record, for the per-client creation quota. Never a raw address. */
  owner?: string;
  /** Workspace this project belongs to (a w_ id). Absent for standalone projects. */
  ws?: string;
  /** Present on a workspace record: its project ids. A workspace key reaches only these. */
  members?: string[];
  kind?: "workspace";
  /** Soft delete: set when deleted, cleared on restore. Nothing is ever purged. */
  trashedAt?: string;
  /** Named checkpoints the person saves in the Versions panel, or an agent saves with save_version. */
  versions?: { id: string; name: string; at: number; ast: ForgeNode }[];
  /** Last snapshots taken before destructive edits, so they can be restored. */
  history?: Hist[];
  /** Trees an undo replaced, so redo can put them back. Cleared by any new edit. */
  redo?: Hist[];
  /** The project theme tokens, when the editor has recorded them. */
  theme?: Record<string, string>;
  /** Read-only share token: /s/<id>?t=<share> renders the built site with no key and no sign-in. */
  share?: string;
};
type Db = { projects: Record<string, ApiProject> };

const FILE = path.join(dataRoot(), "api-store.json"); // Vercel: only /tmp is writable (ephemeral)
const MAX_CREATES_PER_CLIENT = Math.max(5, Number(process.env.MAX_CREATES_PER_CLIENT ?? 60));
const DAY_MS = 86_400_000;

export type CreateLimitCode = "store-full" | "client-quota";
/** A creation the store refused. Routes turn `client-quota` into 429 and `store-full` into 503. */
export class CreateLimitError extends Error {
  code: CreateLimitCode;
  constructor(code: CreateLimitCode, message: string) {
    super(message);
    this.code = code;
  }
}
/**
 * Records this client created in the last 24h. Counted from Blob when it is on: the local JSON is a per-instance
 * cache on Vercel, so a quota read from it would reset on every cold start and never see another instance's work.
 */
async function createdRecently(db: Db, owner: string): Promise<number> {
  const since = Date.now() - DAY_MS;
  if (BLOB_ON) {
    try {
      let cursor: string | undefined;
      let n = 0;
      do {
        const r = await list({ prefix: `quota/${owner}/`, cursor });
        for (const b of r.blobs) {
          const stamp = Number(b.pathname.slice(`quota/${owner}/`.length));
          if (Number.isFinite(stamp) && stamp > since) n += 1;
        }
        cursor = r.hasMore ? r.cursor : undefined;
      } while (cursor);
      return n;
    } catch { /* blob unreachable: fall back to the local view */ }
  }
  let n = 0;
  for (const p of Object.values(db.projects)) if (p.owner === owner && Date.parse(p.createdAt) > since) n += 1;
  return n;
}
async function guardCreate(db: Db, owner?: string): Promise<void> {
  if (Object.keys(db.projects).length >= MAX_PROJECTS) throw new CreateLimitError("store-full", "store full, try again later");
  if (owner && (await createdRecently(db, owner)) >= MAX_CREATES_PER_CLIENT) throw new CreateLimitError("client-quota", "too many projects created from this client today, try later");
}
/** One tiny durable marker per creation, so the quota counts records this instance never cached. */
function markCreated(owner?: string): void {
  if (!BLOB_ON || !owner) return;
  const job = put(`quota/${owner}/${Date.now()}`, "1", { access: "private", allowOverwrite: true, addRandomSuffix: false }).then(() => undefined).catch(() => undefined);
  try { after(job); } catch { void job; }
}

function load(): Db {
  try {
    return JSON.parse(fs.readFileSync(FILE, "utf8")) as Db;
  } catch {
    return { projects: {} };
  }
}
const BLOB_ON = storageOn;
const seen = new Map<string, number>();
/** Durable copy: Vercel Blob. The local file is a per-instance cache, so every instance reads the blob first. */
export async function hydrate(id: string): Promise<void> {
  if (!BLOB_ON || !/^[pw]_[A-Za-z0-9_-]{4,40}$/.test(id)) return;
  const now = Date.now();
  if (now - (seen.get(id) ?? 0) < 800) return;
  try {
    // Let a pending persist land first: fetching mid-put can 404 for a project that exists.
    if (chain.has(id)) await chain.get(id);
    const r = await get(`projects/${id}.json`, { access: "private", useCache: false });
    seen.set(id, now);
    const db = load();
    // A blob miss deletes the local cache copy only when the record is not fresh: a just-created project whose put failed or lagged must not be wiped.
    if (!r || r.statusCode !== 200) {
      const cur = db.projects[id];
      if (cur && now - Date.parse(cur.updatedAt || cur.createdAt) > 120_000) { delete db.projects[id]; save(db, false); }
      return;
    }
    const p = JSON.parse(await new Response(r.stream).text()) as ApiProject;
    db.projects[id] = p;
    save(db, false);
  } catch { /* blob unreachable: use the local cache */ }
}
const chain = new Map<string, Promise<void>>();
const batching = new Set<string>();
/** During a batch (compose, apply_ops) only the local copy is written; endBatch does ONE durable write and waits for it, so the reply never returns before the data is readable. */
export function beginBatch(id: string) { batching.add(id); }
export async function endBatch(id: string) {
  batching.delete(id);
  const p = load().projects[id] ?? null;
  persist(id, p);
  await chain.get(id);
}
function persist(id: string, p: ApiProject | null) {
  if (!BLOB_ON || batching.has(id)) return;
  seen.delete(id);
  const prev = chain.get(id) ?? Promise.resolve();
  const body = JSON.stringify(p);
  const job = prev.then(async () => {
    try {
      if (p) await put(`projects/${id}.json`, body, { access: "private", allowOverwrite: true, addRandomSuffix: false, contentType: "application/json" });
      else await del(`projects/${id}.json`);
    } catch { /* retried on the next write */ }
  });
  chain.set(id, job);
  try { after(job); } catch { void job; }
}
/**
 * Free the cap of records that were created and never read or written again. Creating a
 * project needs no credential, so without this the shared cap fills once and every later
 * create fails for everyone. Only genuinely untouched records go; anything a person can
 * still want (a write, a read, a workspace member, the trash) is kept.
 */
function reclaimRoom(db: Db): void {
  const idle = idleProjectIds(db.projects);
  if (!idle.length) return;
  for (const id of idle) { delete db.projects[id]; persist(id, null); }
  save(db, false);
}
function save(db: Db, sync = true, changed?: string) {
  void sync;
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  const tmp = FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db), { mode: 0o600 });
  fs.renameSync(tmp, FILE);
  if (sync && changed) persist(changed, db.projects[changed] ?? null);
}

export function hashSecret(secret: string, salt = crypto.randomBytes(16).toString("hex")): Cred {
  return { salt, hash: crypto.scryptSync(secret, salt, 32).toString("hex") };
}
export function checkSecret(secret: string, cred: Cred): boolean {
  const a = Buffer.from(crypto.scryptSync(secret, cred.salt, 32).toString("hex"));
  const b = Buffer.from(cred.hash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
export const newSecret = (prefix: string) => `${prefix}_${crypto.randomBytes(24).toString("base64url")}`;
/** Random id/secret part without - or _: those get mangled by markdown-style rendering in agent transports, which has bricked projects in the wild. */
const ALNUM = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const randPart = (n: number) => { const b = crypto.randomBytes(n); let s = ""; for (let i = 0; i < n; i++) s += ALNUM[b[i] % 62]; return s; };
export const newId = (prefix: "p" | "w") => `${prefix}_${randPart(12)}`;
export const newKey = (prefix: string) => `${prefix}_${randPart(32)}`;

export async function createProject(id: string, name: string, ast: ForgeNode, owner?: string): Promise<{ project: ApiProject; key: string; syncToken: string }> {
  const db = load();
  reclaimRoom(db);
  await guardCreate(db, owner);
  if (db.projects[id]) throw new Error("project already connected");
  const key = newKey("sdex_sk");
  const syncToken = newKey("sdex_st");
  const now = new Date().toISOString();
  const project: ApiProject = { id, name, ast, key: hashSecret(key), sync: hashSecret(syncToken), rev: 1, updatedAt: now, createdAt: now, share: newKey("sdx_sh"), ...(owner ? { owner } : {}) };
  db.projects[id] = project;
  save(db, true, id);
  markCreated(owner);
  // Verify-after-create: re-read from disk and authorize with the minted key. A key that cannot read its own project is never handed out.
  if (!authorize(id, `Bearer ${key}`)) { const db2 = load(); delete db2.projects[id]; save(db2, false); throw new Error("create verification failed, try again"); }
  // The durable write has to land before the key and the share link are handed out. persist() schedules it for
  // after the response, so a share link could be answered by another instance that has no record of the
  // project and answer "not available". Awaiting the chain makes the record readable everywhere first.
  await chain.get(id);
  return { project, key, syncToken };
}
/** Wait until this project's pending durable write has landed, so a link handed out now reads anywhere. */
export async function flushProject(id: string): Promise<void> {
  const job = chain.get(id);
  if (job) await job;
}

export function getProject(id: string): ApiProject | null {
  return load().projects[id] ?? null;
}
export function authorize(id: string, authHeader: string | null): ApiProject | null {
  const m = /^Bearer\s+(\S+)$/.exec(authHeader ?? "");
  if (!m) return null;
  const p = getProject(id);
  if (!p) return null;
  if (p.trashedAt) return null;
  return mayAccess(p, m[1]) ? p : null;
}
export function writeProject(id: string, mutate: (p: ApiProject) => void): ApiProject | null {
  const db = load();
  const p = db.projects[id];
  if (!p) return null;
  const before = p.ast;
  mutate(p);
  // Every write that changes the tree leaves one step to go back to, whichever op made it, so undo
  // behaves like the editor's: add_piece, update_node and the rest are undoable, not just deletes.
  if (p.ast !== before) remember(p, before);
  p.redo = [];
  p.rev += 1;
  p.updatedAt = new Date().toISOString();
  save(db, true, id);
  return p;
}
export function touch(id: string) {
  const db = load();
  if (db.projects[id]) {
    db.projects[id].lastUsed = new Date().toISOString();
    save(db, false);
  }
}
export function deleteProject(id: string) {
  const db = load();
  delete db.projects[id];
  save(db, true, id);
}

/** Undo: put the newest snapshot back, and keep the tree it replaced so redo can return it. */
export function undoProject(id: string): { rev: number; ast: ForgeNode } | null {
  const db = load();
  const p = db.projects[id];
  if (!p) return null;
  const last = (p.history ?? []).pop();
  if (!last) return null;
  p.redo = [...(p.redo ?? []), { rev: p.rev, at: new Date().toISOString(), ast: p.ast }].slice(-MAX_HISTORY);
  p.ast = last.ast;
  p.rev += 1;
  p.updatedAt = new Date().toISOString();
  save(db, true, id);
  return { rev: p.rev, ast: p.ast };
}
/** Redo: put back the tree the last undo replaced. */
export function redoProject(id: string): { rev: number; ast: ForgeNode } | null {
  const db = load();
  const p = db.projects[id];
  if (!p) return null;
  const next = (p.redo ?? []).pop();
  if (!next) return null;
  p.history = [...(p.history ?? []), { rev: p.rev, at: new Date().toISOString(), ast: p.ast }].slice(-MAX_HISTORY);
  p.ast = next.ast;
  p.rev += 1;
  p.updatedAt = new Date().toISOString();
  save(db, true, id);
  return { rev: p.rev, ast: p.ast };
}

const MAX_HISTORY = 8;
/** Push one earlier tree onto the history, at most once per revision. Skips very large trees so the record stays small. */
function remember(p: ApiProject, ast: ForgeNode) {
  const h = p.history ?? [];
  if (h.length && h[h.length - 1].rev === p.rev) return;
  if (JSON.stringify(ast).length > 350_000) return;
  p.history = [...h, { rev: p.rev, at: new Date().toISOString(), ast }].slice(-MAX_HISTORY);
}
/** Keep the tree as it was before a destructive edit. Skips very large trees so the stored record stays small. */
export function snapshot(id: string) {
  const db = load();
  const p = db.projects[id];
  if (!p) return;
  remember(p, p.ast);
  save(db, false);
}
/** Soft delete. The record stays in the store and can be restored. */
export function trashProject(id: string): boolean {
  const db = load();
  const p = db.projects[id];
  if (!p) return false;
  p.trashedAt = new Date().toISOString();
  save(db, true, id);
  return true;
}
export function restoreProject(id: string): boolean {
  const db = load();
  const p = db.projects[id];
  if (!p) return false;
  delete p.trashedAt;
  save(db, true, id);
  return true;
}
export async function createWorkspace(owner?: string): Promise<{ workspace: ApiProject; key: string }> {
  const db = load();
  reclaimRoom(db);
  await guardCreate(db, owner);
  const id = newId("w");
  const key = newKey("sdex_wk");
  const now = new Date().toISOString();
  const empty = { id: "root", type: "Page", name: "workspace", props: {}, style: {}, children: [] } as unknown as ForgeNode;
  const workspace: ApiProject = { id, name: "Workspace", ast: empty, key: hashSecret(key), sync: hashSecret(newSecret("unused")), rev: 1, updatedAt: now, createdAt: now, kind: "workspace", members: [], ...(owner ? { owner } : {}) };
  db.projects[id] = workspace;
  save(db, true, id);
  markCreated(owner);
  return { workspace, key };
}
/** Attach a project to a workspace. Both records must already be loaded. Refuses a project that belongs elsewhere. */
export function addMember(wid: string, pid: string): boolean {
  const db = load();
  const w = db.projects[wid], p = db.projects[pid];
  if (!w || w.kind !== "workspace" || !p || p.kind === "workspace") return false;
  if (p.ws && p.ws !== wid) return false;
  p.ws = wid;
  save(db, true, pid);
  // Membership is one tiny marker blob per project: no shared list to overwrite, so concurrent servers can never lose a member.
  if (BLOB_ON) after((async () => { try { await put(`ws/${wid}/${pid}`, "1", { access: "private", allowOverwrite: true, addRandomSuffix: false }); } catch { /* retried on next add */ } })());
  const mem = w.members ?? []; if (!mem.includes(pid)) w.members = [...mem, pid];
  return true;
}
/** True when `bearer` may act on project `p`: its own key, or the key of the workspace it belongs to. Never any other workspace. */
export function mayAccess(p: ApiProject, bearer: string): boolean {
  if (p.kind === "workspace") return checkSecret(bearer, p.key);
  if (checkSecret(bearer, p.key) || checkSecret(bearer, p.sync)) return true;
  if (!p.ws) return false;
  const w = getProject(p.ws);
  return !!w && w.kind === "workspace" && w.id === p.ws && checkSecret(bearer, w.key);
}

/** Every project id attached to a workspace (markers in the blob store, plus any added on this server). */
export async function listMembers(wid: string): Promise<string[]> {
  const out = new Set<string>(getProject(wid)?.members ?? []);
  if (BLOB_ON) {
    try {
      let cursor: string | undefined;
      do { const r = await list({ prefix: `ws/${wid}/`, cursor }); for (const b of r.blobs) out.add(b.pathname.slice(`ws/${wid}/`.length)); cursor = r.hasMore ? r.cursor : undefined; } while (cursor);
    } catch { /* blob unreachable: local view */ }
  }
  return [...out].filter((x) => /^p_[A-Za-z0-9_-]{4,40}$/.test(x));
}
