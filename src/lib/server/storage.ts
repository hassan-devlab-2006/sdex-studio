import type { Dirent } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import * as blob from "@vercel/blob";

/**
 * Where the server keeps its data.
 *
 * On the deployed app that is Vercel Blob. On the desktop build there is no blob store and often no
 * network, so the same four calls land in .forge-data/blobs on the user's own disk. Call shapes match
 * @vercel/blob for exactly the operations the app uses, so a module does not know which one it got.
 */

const USE_BLOB = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const ROOT = path.join(process.env.VERCEL ? "/tmp" : process.cwd(), ".forge-data", "blobs");

/** Storage is always available now: blob in the cloud, the filesystem on a machine. */
export const storageOn = true;

type PutOptions = { access?: "public" | "private"; allowOverwrite?: boolean; addRandomSuffix?: boolean; contentType?: string };

function localPath(pathname: string): string {
  const clean = pathname.replace(/^\/+/, "");
  if (!clean || clean.split("/").includes("..")) throw new Error(`bad blob path: ${pathname}`);
  return path.join(ROOT, clean);
}

export async function put(pathname: string, body: string | Uint8Array | Buffer, options: PutOptions = {}) {
  if (USE_BLOB) return blob.put(pathname, body as never, options as never);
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
}

export async function get(pathname: string, options: { access?: string; useCache?: boolean } = {}) {
  if (USE_BLOB) return blob.get(pathname, options as never);
  const file = localPath(pathname);
  try {
    const bytes = await fs.readFile(file);
    const meta = await fs.readFile(`${file}.meta`, "utf8").then((raw) => JSON.parse(raw) as { contentType?: string }, () => null);
    const contentType = meta?.contentType ?? (pathname.endsWith(".json") ? "application/json" : "application/octet-stream");
    return { statusCode: 200, stream: new Response(new Uint8Array(bytes)).body, blob: { pathname, contentType, size: bytes.length } };
  } catch {
    return { statusCode: 404, stream: null, blob: null };
  }
}

export async function del(pathname: string) {
  if (USE_BLOB) return blob.del(pathname as never);
  const file = localPath(pathname);
  await fs.rm(file, { force: true });
  await fs.rm(`${file}.meta`, { force: true });
}

export async function list(options: { prefix?: string; cursor?: string } = {}) {
  if (USE_BLOB) return blob.list(options as never);
  const prefix = options.prefix ?? "";
  const found: { pathname: string }[] = [];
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
      else found.push({ pathname: path.relative(ROOT, full).split(path.sep).join("/") });
    }
  };
  await walk(localPath(prefix || "."));
  return { blobs: found, hasMore: false, cursor: undefined as string | undefined };
}
