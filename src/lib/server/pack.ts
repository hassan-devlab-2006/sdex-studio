import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { ZipFile } from "./zipread";
import { dataRoot } from "./dataDir";

/**
 * The template pack: the catalogue and its images, fetched on demand instead of shipped.
 *
 * The app carries the parts library and nothing heavy. The first time someone asks for templates,
 * this downloads the pack from the public release, part by part, and joins it into one zip. Parts are
 * kept as they arrive, so a dropped line costs one part rather than the whole download, and the joined
 * zip is checked against the manifest's sha256 before anything is read out of it.
 *
 * The pack is never extracted. Six thousand entries take minutes to write and a person watching a
 * button is not going to wait for it: the zip stays on disk and an entry is read when something asks
 * for it, one small read and an inflate, cached after the first time. That is what makes the install
 * finish when the bytes have arrived rather than when the disk has caught up.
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

export type PackPhase = "idle" | "manifest" | "parts" | "joining" | "verifying" | "done" | "failed";

export type PackStatus = {
  installed: boolean;
  version: number | null;
  templates: number;
  images: number;
  bytes: number;
  running: boolean;
  phase: PackPhase;
  part: number;
  parts: number;
  bytesDone: number;
  bytesTotal: number;
  error: string | null;
};

const root = () => path.join(dataRoot(), "pack");
const partsDir = () => path.join(root(), "parts");
const zipFile = () => path.join(root(), "pack.zip");
const indexFile = () => path.join(root(), "index.json");
const cacheDir = () => path.join(root(), "cache");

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
  built?: string;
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

let open: ZipFile | null = null;

/** The pack zip, opened once and kept: the central directory is 6,000 entries and never changes. */
function zip(): ZipFile | null {
  if (open) return open;
  if (!fs.existsSync(zipFile())) return null;
  try {
    open = ZipFile.open(zipFile());
    return open;
  } catch {
    return null;
  }
}

/**
 * One entry on disk, so the second request for a photo costs a file read.
 *
 * Everything in the pack is small: a template's AST, a photo. The cache is the app's own copy of the
 * entries that have actually been looked at, which is a few megabytes after a working day.
 */
function materialize(entryName: string): string | null {
  const archive = zip();
  if (!archive) return null;
  const entry = archive.entry(entryName);
  if (!entry || entry.size === 0) return null;
  const target = path.join(cacheDir(), entryName);
  try {
    if (fs.existsSync(target) && fs.statSync(target).size === entry.size) return target;
  } catch {
    /* a half-written cache file is no worse than none */
  }
  try {
    const bytes = archive.read(entryName);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const temp = `${target}.${process.pid}.tmp`;
    fs.writeFileSync(temp, bytes);
    fs.renameSync(temp, target);
    return target;
  } catch {
    return null;
  }
}

export function packTemplateFile(id: string): string | null {
  const index = readIndex();
  const entry = index?.templates.find((t) => t.id === id);
  if (!entry) return null;
  return materialize(entry.file);
}

/** A pack image, by the path a template uses: "/brandimg/cafe_amazon/01-item.webp". */
export function packImageFile(url: string): string | null {
  if (!url.startsWith("/brandimg/")) return null;
  const rel = url.slice("/brandimg/".length);
  if (rel.includes("..")) return null;
  return materialize(`images/${rel}`);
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
      let done = 0;
      for (const [i, part] of manifest.parts.entries()) {
        const file = path.join(partsDir(), part.name);
        const have = fs.existsSync(file) && fs.statSync(file).size === part.bytes;
        if (!have) await fetchTo(`${BASE}/${part.name}`, file);
        done += part.bytes;
        state.part = i + 1;
        state.bytesDone = done;
      }
      state.phase = "joining";
      const joined = zipFile();
      const out = fs.createWriteStream(joined);
      // The parts are written one after another into one stream, with backpressure, so joining costs a
      // chunk of memory rather than a second copy of the pack.
      for (const part of manifest.parts) {
        for await (const chunk of fs.createReadStream(path.join(partsDir(), part.name), { highWaterMark: 1 << 20 })) {
          if (!out.write(chunk)) await new Promise<void>((drain) => out.once("drain", () => drain()));
        }
      }
      await new Promise<void>((resolve, reject) => {
        out.end(() => resolve());
        out.on("error", reject);
      });
      state.phase = "verifying";
      const got = await sha(joined);
      if (got !== manifest.zipSha256) throw new Error(`the joined pack does not match its manifest (${got.slice(0, 12)} vs ${manifest.zipSha256.slice(0, 12)})`);
      open = null;
      const archive = zip();
      if (!archive) throw new Error("the pack arrived but cannot be opened");
      if (!archive.has("index.json")) throw new Error("the pack carries no index.json");
      // The index is the only thing written out of the zip. It is what the tabs read, and its presence
      // is what "installed" means, so the install is done the moment it lands.
      fs.writeFileSync(indexFile(), archive.read("index.json"));
      const index = readIndex();
      if (!index) throw new Error("the pack's index.json could not be read back");
      // The parts are the same bytes as the zip; keeping both would be 1.2 GB on someone's disk.
      fs.rmSync(partsDir(), { recursive: true, force: true });
      Object.assign(state, {
        running: false,
        phase: "done",
        installed: true,
        version: index.version,
        templates: index.templates.length,
        images: index.images ?? 0,
        bytes: index.bytes ?? manifest.zipBytes,
      });
    } catch (error) {
      Object.assign(state, { running: false, phase: "failed", error: String((error as Error).message).slice(0, 300) });
    } finally {
      running = null;
    }
  })();
  return packStatus();
}
