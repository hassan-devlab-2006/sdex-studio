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
  /** Saved source-file edits, when a project is shared through the server-side project API. */
  codeFiles?: Record<string, string>;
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
 * Records this client created in the last 24h, from one counter key per client. It used to be one blob per
 * creation, which cost a list on every create and left hundreds of one-byte objects behind.
 */
async function createdRecently(db: Db, owner: string): Promise<number> {
  const since = Date.now() - DAY_MS;
  if (BLOB_ON) {
    try {
      const r = await get(`quota/${owner}.json`, { access: "private", useCache: false });
      if (r && r.statusCode === 200) {
        const body = JSON.parse(await new Response(r.stream).text()) as { at?: number[] };
        return (body.at ?? []).filter((t) => t > since).length;
      }
    } catch { /* store unreachable: fall back to the local view */ }
  }
  let n = 0;
  for (const p of Object.values(db.projects)) if (p.owner === owner && Date.parse(p.createdAt) > since) n += 1;
  return n;
}
async function guardCreate(db: Db, owner?: string): Promise<void> {
  if (Object.keys(db.projects).length >= MAX_PROJECTS) throw new CreateLimitError("store-full", "store full, try again later");
  if (owner && (await createdRecently(db, owner)) >= MAX_CREATES_PER_CLIENT) throw new CreateLimitError("client-quota", "too many projects created from this client today, try later");
}
/** One counter key per client: read, append, write. Two operations per create, and no growing object count. */
async function markCreated(owner?: string): Promise<void> {
  if (!BLOB_ON || !owner) return;
  const since = Date.now() - DAY_MS;
  const key = `quota/${owner}.json`;
  let at: number[] = [];
  try {
    const r = await get(key, { access: "private", useCache: false });
    if (r && r.statusCode === 200) at = (JSON.parse(await new Response(r.stream).text()) as { at?: number[] }).at ?? [];
  } catch { /* start a fresh counter */ }
  at = [...at.filter((t) => t > since), Date.now()];
  await put(key, JSON.stringify({ at }), { access: "private", allowOverwrite: true, addRandomSuffix: false, contentType: "application/json" });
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

/* ---------------------------------- how a project is stored ----------------------------------
 * Three keys instead of one record, because one record was 450 KB to 1.09 MB and every keystroke rewrote
 * all of it, undo history included:
 *   projects/<id>/meta.json  the small, rarely changing part: name, share token, key hashes, owner, workspace
 *   projects/<id>/ast.json   the tree and its revision
 *   projects/<id>/hist.json  the undo stack and saved versions
 * A tree edit writes the tree only. A rename writes meta only. The undo stack is written when it actually
 * changes, not on every edit. A record written before this layout (projects/<id>.json) is still read.
 */
const keysOf = (id: string) => ({
  meta: `projects/${id}/meta.json`,
  ast: `projects/${id}/ast.json`,
  hist: `projects/${id}/hist.json`,
  legacy: `projects/${id}.json`,
});
type MetaDoc = Omit<ApiProject, "ast" | "history" | "versions" | "redo">;
type AstDoc = { rev: number; ast: ForgeNode };
type HistDoc = { history?: Hist[]; versions?: ApiProject["versions"]; redo?: Hist[] };
const WRITE_WINDOW_MS = 1200;
const json = { access: "private", allowOverwrite: true, addRandomSuffix: false, contentType: "application/json" } as const;

const sigs = new Map<string, { meta: string; ast: string; hist: string }>();
const dirty = new Set<string>();
const jobs = new Map<string, Promise<void>>();

/** Write whatever is in memory for this project now, skipping the parts that did not change. */
async function writeNow(id: string): Promise<void> {
  const k = keysOf(id);
  const p = load().projects[id] ?? null;
  if (!p) {
    await del(k.meta).catch(() => {});
    await del(k.ast).catch(() => {});
    await del(k.hist).catch(() => {});
    await del(k.legacy).catch(() => {});
    sigs.delete(id);
    return;
  }
  const meta: MetaDoc = { ...p } as MetaDoc;
  delete (meta as { ast?: ForgeNode }).ast;
  delete (meta as { history?: unknown }).history;
  delete (meta as { versions?: unknown }).versions;
  delete (meta as { redo?: unknown }).redo;
  const metaSig = JSON.stringify(meta);
  const astSig = `${p.rev}:${p.ast?.id ?? ""}`;
  const histSig = `${p.history?.length ?? 0}:${p.versions?.length ?? 0}:${p.versions?.[p.versions.length - 1]?.at ?? 0}`;
  const last = sigs.get(id);
  try {
    if (!last || last.meta !== metaSig) await put(k.meta, metaSig, json);
    if (!last || last.ast !== astSig) await put(k.ast, JSON.stringify({ rev: p.rev, ast: p.ast } satisfies AstDoc), json);
    if (!last || last.hist !== histSig) await put(k.hist, JSON.stringify({ history: p.history, versions: p.versions, redo: p.redo } satisfies HistDoc), json);
    sigs.set(id, { meta: metaSig, ast: astSig, hist: histSig });
  } catch { /* the next write retries; a failed write must not break the request */ }
}

/**
 * A write is scheduled, not done: at most one per project per WRITE_WINDOW_MS, so a run of forty agent edits
 * costs one write of the final tree instead of forty writes of a megabyte. A caller that must be readable
 * everywhere immediately (create, build, a share link) awaits flushProject.
 */
function schedule(id: string): void {
  dirty.add(id);
  if (jobs.has(id)) return;
  const job = (async () => {
    await new Promise((r) => setTimeout(r, WRITE_WINDOW_MS));
    while (dirty.has(id)) {
      dirty.delete(id);
      await writeNow(id);
    }
    jobs.delete(id);
  })();
  jobs.set(id, job);
  try { after(job); } catch { void job; }
}

/** Durable copy. The local file is a per-instance cache, so every instance reads storage first. */
export async function hydrate(id: string, options: { history?: boolean } = {}): Promise<void> {
  if (!BLOB_ON || !/^[pw]_[A-Za-z0-9_-]{4,40}$/.test(id)) return;
  const now = Date.now();
  if (now - (seen.get(id) ?? 0) < 800) return;
  try {
    if (jobs.has(id)) await jobs.get(id);
    const k = keysOf(id);
    const db = load();
    const metaRes = await get(k.meta, { access: "private", useCache: false });
    if (metaRes && metaRes.statusCode === 200) {
      const meta = JSON.parse(await new Response(metaRes.stream).text()) as MetaDoc;
      const astRes = await get(k.ast, { access: "private", useCache: false });
      const astDoc = astRes && astRes.statusCode === 200 ? (JSON.parse(await new Response(astRes.stream).text()) as AstDoc) : null;
      if (!astDoc) return;
      const histDoc = options.history
        ? await get(k.hist, { access: "private", useCache: false }).then((r) => (r && r.statusCode === 200 ? (new Response(r.stream).text().then((t) => JSON.parse(t) as HistDoc)) : null), () => null)
        : null;
      seen.set(id, now);
      db.projects[id] = { ...(meta as ApiProject), ast: astDoc.ast, rev: astDoc.rev, ...(histDoc ?? {}) };
      sigs.set(id, { meta: JSON.stringify(meta), ast: `${astDoc.rev}:${astDoc.ast?.id ?? ""}`, hist: `${histDoc?.history?.length ?? 0}:${histDoc?.versions?.length ?? 0}:${histDoc?.versions?.[histDoc.versions.length - 1]?.at ?? 0}` });
      save(db, false);
      return;
    }
    // A record from before the split: one JSON object under projects/<id>.json.
    const legacy = await get(k.legacy, { access: "private", useCache: false });
    seen.set(id, now);
    if (!legacy || legacy.statusCode !== 200) {
      const cur = db.projects[id];
      if (cur && now - Date.parse(cur.updatedAt || cur.createdAt) > 120_000) { delete db.projects[id]; save(db, false); }
      return;
    }
    const p = JSON.parse(await new Response(legacy.stream).text()) as ApiProject;
    db.projects[id] = p;
    save(db, false);
  } catch { /* store unreachable: use the local cache */ }
}
const batching = new Set<string>();
/** During a batch (compose, apply_ops) only the local copy is written; endBatch does ONE durable write and waits for it. */
export function beginBatch(id: string) { batching.add(id); }
export async function endBatch(id: string) {
  batching.delete(id);
  persist(id, load().projects[id] ?? null);
  await flushProject(id);
}
function persist(id: string, p: ApiProject | null) {
  if (!BLOB_ON || batching.has(id)) return;
  void p;
  seen.delete(id);
  schedule(id);
}
/** Wait until this project's memory state is on durable storage. */
export async function flushProject(id: string): Promise<void> {
  if (!BLOB_ON) return;
  const job = jobs.get(id);
  if (job) { await job; return; }
  if (sigs.has(id) || load().projects[id]) await writeNow(id);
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
  await markCreated(owner);
  // Verify-after-create: re-read from disk and authorize with the minted key. A key that cannot read its own project is never handed out.
  if (!authorize(id, `Bearer ${key}`)) { const db2 = load(); delete db2.projects[id]; save(db2, false); throw new Error("create verification failed, try again"); }
  // The durable write has to land before the key and the share link are handed out: persist() schedules the
  // write after the response, so a share link answered by another instance would find no record.
  await flushProject(id);
  return { project, key, syncToken };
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
