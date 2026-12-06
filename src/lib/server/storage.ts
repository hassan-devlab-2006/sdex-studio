import type { Dirent } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import * as blob from "@vercel/blob";
import { dataRoot } from "./dataDir";

/**
 * The one place the app talks to storage.
 *
 * Every durable write in the app goes through the `Store` interface below, and the backend is a
 * configuration choice (`STORAGE_BACKEND`), not a rewrite: `blob` on Vercel, `fs` on a machine, `memory`
 * for a test. Call sites keep using the four functions at the bottom of this file, so moving to a
 * different provider means writing one more `Store` and changing one environment variable.
 *
 * The four calls are the whole contract: put, get, del, list. Anything a new backend must support beyond
 * these would be a new kind of operation for the app, so it belongs here and not in a call site.
 */

export type PutOptions = { access?: "public" | "private"; allowOverwrite?: boolean; addRandomSuffix?: boolean; contentType?: string };
export type GetOptions = { access?: string; useCache?: boolean };
export type ListOptions = { prefix?: string; cursor?: string };
export type StoredObject = { pathname: string; size?: number; uploadedAt?: string };
export type PutResult = { url: string; pathname: string; contentType: string };
export type GetResult = { statusCode: number; stream: ReadableStream | null; blob: { pathname: string; contentType: string; size: number } | null };
export type ListResult = { blobs: StoredObject[]; hasMore: boolean; cursor?: string };

export type Store = {
  readonly backend: "blob" | "fs" | "memory";
  put(pathname: string, body: string | Uint8Array | Buffer, options?: PutOptions): Promise<PutResult>;
  get(pathname: string, options?: GetOptions): Promise<GetResult>;
  del(pathname: string): Promise<void>;
  list(options?: ListOptions): Promise<ListResult>;
};

/** Operation counter. One increment per call the backend is asked to make, which is what a provider bills. */
const ops = { put: 0, get: 0, del: 0, list: 0 };
export function storageOps() {
  return { ...ops, total: ops.put + ops.get + ops.del + ops.list };
}

/* ---------------------------------- Vercel Blob ---------------------------------- */

function blobStore(): Store {
  return {
    backend: "blob",
    async put(pathname, body, options = {}) {
      const r = await blob.put(pathname, body as never, options as never);
      return { url: (r as { url?: string }).url ?? "", pathname: (r as { pathname?: string }).pathname ?? pathname, contentType: options.contentType ?? "application/octet-stream" };
    },
    async get(pathname, options = {}) {
      const r = await blob.get(pathname, options as never);
      return r as unknown as GetResult;
    },
    async del(pathname) {
      await blob.del(pathname as never);
    },
    async list(options = {}) {
      const r = (await blob.list(options as never)) as unknown as ListResult;
      return { blobs: r.blobs ?? [], hasMore: Boolean(r.hasMore), cursor: r.cursor };
    },
  };
}

/* ------------------------------- a machine's disk -------------------------------- */

const ROOT = path.join(dataRoot(), "blobs");

function localPath(pathname: string): string {
  const clean = pathname.replace(/^\/+/, "");
  if (!clean || clean.split("/").includes("..")) throw new Error(`bad blob path: ${pathname}`);
  return path.join(ROOT, clean);
}

function fsStore(): Store {
  return {
    backend: "fs",
    async put(pathname, body, options = {}) {
      const file = localPath(pathname);
      if (options.allowOverwrite === false) {
        const exists = await fs.access(file).then(() => true, () => false);
        if (exists) throw new Error(`blob already exists: ${pathname}`);
      }
      await fs.mkdir(path.dirname(file), { recursive: true });
      const bytes = typeof body === "string" ? Buffer.from(body) : Buffer.from(body);
      await fs.writeFile(file, bytes);
      if (options.contentType) await fs.writeFile(`${file}.meta`, JSON.stringify({ contentType: options.contentType }));
      return { url: `local://${pathname}`, pathname, contentType: options.contentType ?? "application/octet-stream" };
    },
    async get(pathname) {
      const file = localPath(pathname);
      try {
        const bytes = await fs.readFile(file);
        const meta = await fs.readFile(`${file}.meta`, "utf8").then((raw) => JSON.parse(raw) as { contentType?: string }, () => null);
        const contentType = meta?.contentType ?? (pathname.endsWith(".json") ? "application/json" : "application/octet-stream");
        return { statusCode: 200, stream: new Response(new Uint8Array(bytes)).body, blob: { pathname, contentType, size: bytes.length } };
      } catch {
        return { statusCode: 404, stream: null, blob: null };
      }
    },
    async del(pathname) {
      const file = localPath(pathname);
      await fs.rm(file, { force: true });
      await fs.rm(`${file}.meta`, { force: true });
    },
    async list(options = {}) {
      const prefix = options.prefix ?? "";
      const found: StoredObject[] = [];
      const walk = async (dir: string) => {
        let entries: Dirent[];
        try {
          entries = await fs.readdir(dir, { withFileTypes: true, encoding: "utf8" });
        } catch {
          return;
        }
        for (const entry of entries) {
          if (entry.name.endsWith(".meta")) continue;
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) await walk(full);
          else {
            const stat = await fs.stat(full).catch(() => null);
            found.push({ pathname: path.relative(ROOT, full).split(path.sep).join("/"), size: stat?.size, uploadedAt: stat?.mtime.toISOString() });
          }
        }
      };
      await walk(localPath(prefix || "."));
      return { blobs: found, hasMore: false };
    },
  };
}

/* ------------------------------------ memory ------------------------------------- */

function memoryStore(): Store {
  const map = new Map<string, { body: Buffer; contentType: string; at: string }>();
  return {
    backend: "memory",
    async put(pathname, body, options = {}) {
      if (options.allowOverwrite === false && map.has(pathname)) throw new Error(`blob already exists: ${pathname}`);
      map.set(pathname, { body: typeof body === "string" ? Buffer.from(body) : Buffer.from(body), contentType: options.contentType ?? "application/octet-stream", at: new Date().toISOString() });
      return { url: `memory://${pathname}`, pathname, contentType: options.contentType ?? "application/octet-stream" };
    },
    async get(pathname) {
      const hit = map.get(pathname);
      if (!hit) return { statusCode: 404, stream: null, blob: null };
      return { statusCode: 200, stream: new Response(new Uint8Array(hit.body)).body, blob: { pathname, contentType: hit.contentType, size: hit.body.length } };
    },
    async del(pathname) {
      map.delete(pathname);
    },
    async list(options = {}) {
      const prefix = options.prefix ?? "";
      const blobs = [...map.entries()].filter(([k]) => k.startsWith(prefix)).map(([pathname, v]) => ({ pathname, size: v.body.length, uploadedAt: v.at }));
      return { blobs, hasMore: false };
    },
  };
}

/* -------------------------------- the choice ------------------------------------ */

/**
 * `STORAGE_BACKEND=blob|fs|memory` picks the backend. With nothing set, the behaviour is what it has
 * always been: blob when a blob token is present (Vercel), the machine's own data folder otherwise.
 */
function choose(): Store {
  const wanted = (process.env.STORAGE_BACKEND ?? "").trim().toLowerCase();
  if (wanted === "memory") return memoryStore();
  if (wanted === "fs") return fsStore();
  if (wanted === "blob") return blobStore();
  return process.env.BLOB_READ_WRITE_TOKEN ? blobStore() : fsStore();
}

export const store: Store = choose();
export const storageBackend = store.backend;
/** Storage is always available now: a blob in the cloud, a folder on a machine, a map in a test. */
export const storageOn = true;

export async function put(pathname: string, body: string | Uint8Array | Buffer, options: PutOptions = {}): Promise<PutResult> {
  ops.put += 1;
  return store.put(pathname, body, options);
}

export async function get(pathname: string, options: GetOptions = {}): Promise<GetResult> {
  ops.get += 1;
  return store.get(pathname, options);
}

export async function del(pathname: string): Promise<void> {
  ops.del += 1;
  return store.del(pathname);
}

export async function list(options: ListOptions = {}): Promise<ListResult> {
  ops.list += 1;
  return store.list(options);
}
