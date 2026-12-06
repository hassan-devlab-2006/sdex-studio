import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { Unzip, UnzipInflate } from "fflate";
import { dataRoot } from "./dataDir";

/**
 * The template pack: the catalogue and its images, fetched on demand instead of shipped.
 *
 * The app carries the parts library and nothing heavy. The first time someone asks for templates,
 * this downloads the pack from the public release, part by part, and unpacks it into the app's own
 * storage. Parts are kept as they arrive, so a dropped line costs one part rather than the whole
 * download, and the joined zip is checked against the manifest's sha256 before anything is unpacked.
 *
 * Release: https://github.com/hassan-devlab-2006/sdex-studio/releases/tag/templates-v1
 * Built by scripts/build-pack.mts.
 */

const RELEASE_TAG = process.env.FORGE_PACK_TAG?.trim() || "templates-v1";
/** Where the parts are served from. The release, unless a mirror or a test server is named. */
const BASE = process.env.FORGE_PACK_BASE?.trim().replace(/\/$/, "") || `https://github.com/hassan-devlab-2006/sdex-studio/releases/download/${RELEASE_TAG}`;

export type PackManifest = {
  version: number;
  templates: number;
  images: number;
  zipBytes: number;
  zipSha256: string;
  parts: { name: string; bytes: number; sha256: string }[];
};

export type PackStatus = {
  installed: boolean;
  version: number | null;
  templates: number;
  images: number;
  bytes: number;
  running: boolean;
  phase: "idle" | "manifest" | "parts" | "joining" | "unpacking" | "done" | "failed";
  part: number;
  parts: number;
  bytesDone: number;
  bytesTotal: number;
  error: string | null;
};

const root = () => path.join(dataRoot(), "pack");
const partsDir = () => path.join(root(), "parts");
const indexFile = () => path.join(root(), "index.json");
const templatesDir = () => path.join(root(), "templates");
const imagesDir = () => path.join(root(), "images");

const state: PackStatus = {
  installed: false,
  version: null,
  templates: 0,
  images: 0,
  bytes: 0,
  running: false,
  phase: "idle",
  part: 0,
  parts: 0,
  bytesDone: 0,
  bytesTotal: 0,
  error: null,
};

/** What is installed right now, plus what a running download has done so far. */
export function packStatus(): PackStatus {
  if (!state.running && state.phase !== "failed") {
    const index = readIndex();
    if (index) {
      state.installed = true;
      state.version = index.version;
      state.templates = index.templates.length;
      state.images = index.images ?? 0;
      state.bytes = index.bytes ?? 0;
      if (state.phase === "idle") state.phase = "done";
    }
  }
  return { ...state };
}

export type PackIndex = {
  version: number;
  built: string;
  templates: { id: string; name: string; category: string; categoryLabel: string; archetype: string; file: string; bytes: number }[];
  images?: number;
  bytes?: number;
};

export function readIndex(): PackIndex | null {
  try {
    return JSON.parse(fs.readFileSync(indexFile(), "utf8")) as PackIndex;
  } catch {
    return null;
  }
}

export function packTemplateFile(id: string): string | null {
  const index = readIndex();
  const entry = index?.templates.find((t) => t.id === id);
  if (!entry) return null;
  const file = path.join(root(), entry.file);
  return fs.existsSync(file) ? file : null;
}

/** A pack image, by the path a template uses: "/brandimg/cafe_amazon/01-item.webp". */
export function packImageFile(url: string): string | null {
  if (!url.startsWith("/brandimg/")) return null;
  const rel = url.slice("/brandimg/".length);
  if (rel.includes("..")) return null;
  const file = path.join(imagesDir(), rel);
  return fs.existsSync(file) ? file : null;
}

const sha = async (file: string): Promise<string> => {
  const hash = createHash("sha256");
  await pipeline(fs.createReadStream(file), hash);
  return hash.digest("hex");
};

async function fetchTo(url: string, file: string): Promise<void> {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  await pipeline(Readable.fromWeb(res.body as Parameters<typeof Readable.fromWeb>[0]), fs.createWriteStream(file));
}

/**
 * Unpacks the joined zip into the pack directory, one entry at a time.
 *
 * fflate's streaming Unzip hands each entry's bytes over in chunks and says when an entry ends with
 * the third argument, so each file goes to disk as it arrives and 600 MB never sits in memory. The
 * read stream pauses while a write is behind, so a big entry cannot pile up in the heap either.
 */
async function unpack(zipFile: string): Promise<number> {
  let files = 0;
  let skipped = 0;
  const writing: Promise<void>[] = [];
  const rootDir = path.resolve(root());
  await new Promise<void>((resolve, reject) => {
    let failed = false;
    const fail = (error: unknown) => {
      if (failed) return;
      failed = true;
      reject(error instanceof Error ? error : new Error(String(error)));
    };
    const unzip = new Unzip((entry) => {
      if (entry.name.endsWith("/")) return;
      const target = path.resolve(rootDir, entry.name);
      if (!target.startsWith(rootDir + path.sep)) return;
      // Already here at the right size: a run that was cut off mid-unpack picks up where it stopped
      // instead of writing the same 600 MB again.
      if (entry.originalSize !== undefined && fs.existsSync(target) && fs.statSync(target).size === entry.originalSize) {
        skipped += 1;
        entry.ondata = () => {};
        try {
          entry.start();
        } catch {
          /* nothing to read: the file is already on disk */
        }
        return;
      }
      fs.mkdirSync(path.dirname(target), { recursive: true });
      // Opened on the entry's first byte, not when the entry is announced: a zip announces every
      // entry up front, and one open stream per entry is thousands of file descriptors at once.
      let out: fs.WriteStream | null = null;
      const open = () => (out ??= fs.createWriteStream(target, { highWaterMark: 1 << 20 }));
      entry.ondata = (err, chunk, final) => {
        if (err) {
          out?.destroy();
          fail(err);
          return;
        }
        if (chunk && chunk.length && !open().write(chunk)) {
          src.pause();
          out!.once("drain", () => src.resume());
        }
        if (final) {
          files += 1;
          const stream = open();
          writing.push(new Promise<void>((done, bad) => stream.end(() => done()).on("error", bad)));
        }
      };
      // fflate only routes an entry's bytes once the entry is started; without this the handler is
      // told about every file and no file ever receives a byte.
      try {
        entry.start();
      } catch (error) {
        fail(error);
      }
    });
    unzip.register(UnzipInflate);
    const src = fs.createReadStream(zipFile, { highWaterMark: 1 << 20 });
    src.on("data", (chunk) => unzip.push(chunk as Uint8Array));
    src.on("error", fail);
    src.on("end", () => {
      try {
        unzip.push(new Uint8Array(0), true);
      } catch (error) {
        fail(error);
        return;
      }
      Promise.all(writing).then(() => resolve(), fail);
    });
  });
  if (skipped) console.log(`[pack] unpacked ${files} files, ${skipped} already on disk`);
  return files + skipped;
}

let running: Promise<void> | null = null;

/** Starts the download. Calling it twice while one is running returns the same run. */
export function startPackDownload(): PackStatus {
  if (running) return packStatus();
  running = (async () => {
    Object.assign(state, { running: true, phase: "manifest", part: 0, bytesDone: 0, error: null, installed: false });
    try {
      fs.mkdirSync(partsDir(), { recursive: true });
      const manifestRes = await fetch(`${BASE}/manifest.json`);
      if (!manifestRes.ok) throw new Error(`manifest ${manifestRes.status}`);
      const manifest = (await manifestRes.json()) as PackManifest;
      state.parts = manifest.parts.length;
      state.bytesTotal = manifest.zipBytes;
      state.phase = "parts";
      for (const [i, part] of manifest.parts.entries()) {
        const file = path.join(partsDir(), part.name);
        const have = fs.existsSync(file) && fs.statSync(file).size === part.bytes;
        if (!have) await fetchTo(`${BASE}/${part.name}`, file);
        state.part = i + 1;
        state.bytesDone = manifest.parts.slice(0, i + 1).reduce((n, p) => n + p.bytes, 0);
      }
      state.phase = "joining";
      const joined = path.join(root(), "pack.zip");
      const out = fs.createWriteStream(joined);
      // The parts are written one after another into one stream, with backpressure, so joining costs a
      // chunk of memory rather than a second copy of the pack.
      for (const part of manifest.parts) {
        for await (const chunk of fs.createReadStream(path.join(partsDir(), part.name))) {
          if (!out.write(chunk)) await new Promise<void>((done) => out.once("drain", () => done()));
        }
      }
      await new Promise<void>((resolve, reject) => {
        out.end(() => resolve());
        out.on("error", reject);
      });
      const got = await sha(joined);
      if (got !== manifest.zipSha256) throw new Error(`the joined pack does not match its manifest (${got.slice(0, 12)} vs ${manifest.zipSha256.slice(0, 12)})`);
      state.phase = "unpacking";
      await unpack(joined);
      const index = readIndex();
      if (!index) throw new Error("the pack unpacked but carries no index.json");
      fs.rmSync(joined, { force: true });
      Object.assign(state, { running: false, phase: "done", installed: true, version: index.version, templates: index.templates.length, images: index.images ?? 0, bytes: index.bytes ?? manifest.zipBytes });
    } catch (error) {
      Object.assign(state, { running: false, phase: "failed", error: String((error as Error).message).slice(0, 300) });
    } finally {
      running = null;
    }
  })();
  return packStatus();
}
