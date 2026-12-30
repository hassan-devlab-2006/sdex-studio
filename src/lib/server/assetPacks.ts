import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { ZipFile } from "./zipread";
import { dataRoot } from "./dataDir";
import { parseDanceCatalog } from "../mascot/motion";

export const PACK_CATEGORIES = ["templates", "company", "images", "characters", "dances"] as const;
export type PackCategory = (typeof PACK_CATEGORIES)[number];
export type PackPhase = "idle" | "manifest" | "parts" | "joining" | "verifying" | "done" | "failed";
export type PackStatus = {
  category: PackCategory;
  title: string;
  installed: boolean;
  version: number | null;
  files: number;
  bytes: number;
  running: boolean;
  phase: PackPhase;
  part: number;
  parts: number;
  bytesDone: number;
  bytesTotal: number;
  error: string | null;
};

type ManifestPart = { name: string; bytes: number; sha256: string };
type PackManifest = { category: PackCategory; version: number; files: number; zipBytes: number; zipSha256: string; parts: ManifestPart[] };
type Installed = { category: PackCategory; version: number; files: number; bytes: number; zipSha256: string; installedAt: string };
const TITLES: Record<PackCategory, string> = {
  templates: "Templates",
  company: "Company assets",
  images: "Images",
  characters: "Characters",
  dances: "Dances",
};
const BASE = process.env.FORGE_ASSET_PACK_BASE?.trim().replace(/\/$/, "")
  || "https://github.com/hassan-devlab-2006/sdex-studio/releases/download/asset-packs-v1";
const MAX_PACK_BYTES = 3_500_000_000;
const MAX_PART_BYTES = 64_000_000;
const MAX_PACK_FILES = 200_000;
const MAX_ASSET_BYTES = 256_000_000;
const state = new Map<PackCategory, PackStatus>();
const running = new Map<PackCategory, Promise<void>>();
const archives = new Map<PackCategory, ZipFile>();

const packRoot = (category: PackCategory) => path.join(dataRoot(), "asset-packs", category);
const archivePath = (category: PackCategory) => path.join(packRoot(category), "pack.zip");
const installedPath = (category: PackCategory) => path.join(packRoot(category), "installed.json");
const partRoot = (category: PackCategory) => path.join(packRoot(category), "parts");

function cleanCategory(value: string | null | undefined): PackCategory | null {
  return PACK_CATEGORIES.find((category) => category === value) ?? null;
}
function readInstalled(category: PackCategory): Installed | null {
  try {
    const installed = JSON.parse(fs.readFileSync(installedPath(category), "utf8")) as Installed;
    if (installed.category !== category || !Number.isInteger(installed.version) || !fs.existsSync(archivePath(category))) return null;
    if (fs.statSync(archivePath(category)).size !== installed.bytes) return null;
    return installed;
  } catch {
    return null;
  }
}
function status(category: PackCategory): PackStatus {
  const current = state.get(category) ?? {
    category, title: TITLES[category], installed: false, version: null, files: 0, bytes: 0,
    running: false, phase: "idle" as PackPhase, part: 0, parts: 0, bytesDone: 0, bytesTotal: 0, error: null,
  };
  if (!current.running && current.phase !== "failed") {
    const installed = readInstalled(category);
    if (installed) Object.assign(current, { installed: true, version: installed.version, files: installed.files, bytes: installed.bytes, phase: "done" });
    else Object.assign(current, { installed: false, version: null, files: 0, bytes: 0, phase: current.phase === "done" ? "idle" : current.phase });
  }
  state.set(category, current);
  return { ...current };
}
export function allPackStatuses(): PackStatus[] {
  return PACK_CATEGORIES.map(status);
}
export function packStatus(categoryValue: string | null | undefined): PackStatus | null {
  const category = cleanCategory(categoryValue);
  return category ? status(category) : null;
}

async function sha256(file: string): Promise<string> {
  const hash = createHash("sha256");
  await pipeline(fs.createReadStream(file), hash);
  return hash.digest("hex");
}
function validSha(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{64}$/i.test(value);
}
async function readManifest(category: PackCategory): Promise<PackManifest> {
  const response = await fetch(`${BASE}/${category}-manifest.json`, { cache: "no-store" });
  if (!response.ok) throw new Error(`manifest request failed (${response.status})`);
  const raw = await response.json() as Partial<PackManifest>;
  if (raw.category !== category || !Number.isInteger(raw.version) || Number(raw.version) < 1
    || !Number.isInteger(raw.files) || Number(raw.files) < 0 || Number(raw.files) > MAX_PACK_FILES
    || !Number.isInteger(raw.zipBytes) || Number(raw.zipBytes) < 1 || Number(raw.zipBytes) > MAX_PACK_BYTES
    || !validSha(raw.zipSha256) || !Array.isArray(raw.parts) || raw.parts.length < 1 || raw.parts.length > 4096) {
    throw new Error("the pack manifest has an invalid shape");
  }
  let total = 0;
  const parts: ManifestPart[] = [];
  for (const [index, item] of raw.parts.entries()) {
    if (!item || typeof item.name !== "string" || item.name !== `${category}-part-${String(index + 1).padStart(4, "0")}.bin`
      || !Number.isInteger(item.bytes) || item.bytes < 1 || item.bytes > MAX_PART_BYTES || !validSha(item.sha256)) {
      throw new Error("the pack manifest has an invalid part");
    }
    total += item.bytes;
    parts.push({ name: item.name, bytes: item.bytes, sha256: item.sha256 });
  }
  if (total !== raw.zipBytes) throw new Error("the pack manifest byte total does not match its parts");
  return { category, version: Number(raw.version), files: Number(raw.files), zipBytes: Number(raw.zipBytes), zipSha256: raw.zipSha256, parts };
}

async function fetchPart(category: PackCategory, part: ManifestPart, target: string): Promise<void> {
  const response = await fetch(`${BASE}/${part.name}`, { cache: "no-store" });
  if (!response.ok || !response.body) throw new Error(`part download failed (${response.status})`);
  const temp = `${target}.${process.pid}.tmp`;
  try {
    await pipeline(Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]), fs.createWriteStream(temp));
    if (fs.statSync(temp).size !== part.bytes) throw new Error(`${part.name} has the wrong size`);
    const actual = await sha256(temp);
    if (actual !== part.sha256) throw new Error(`${part.name} does not match its SHA-256`);
    fs.renameSync(temp, target);
  } catch (error) {
    fs.rmSync(temp, { force: true });
    throw error;
  }
}

function validEntry(name: string): boolean {
  if (!name || name.startsWith("/") || name.includes("\\") || name.includes("\0")) return false;
  const parts = name.split("/").filter((part, index, all) => !(index === all.length - 1 && part === ""));
  return parts.length > 0 && parts.every((part) => part !== "" && part !== "." && part !== "..");
}
function validateArchive(category: PackCategory, archive: ZipFile): void {
  const names = archive.names();
  if (!names.length || names.some((name) => !validEntry(name))) throw new Error("the archive contains an unsafe file path");
  const hasPrefix = (prefix: string) => names.some((name) => name.startsWith(prefix) && !name.endsWith("/"));
  const valid = category === "templates" ? archive.has("index.json") && hasPrefix("templates/")
    : category === "images" ? hasPrefix("brandimg/")
      : category === "company" ? hasPrefix("brandlogos/") || hasPrefix("brandfonts/")
        : category === "characters" ? hasPrefix("characters/") || hasPrefix("mascots/") || hasPrefix("emoji/")
          : archive.has("dances/index.json");
    if (!valid) throw new Error(`the ${category} archive is missing its expected content`);
}

async function joinAndInstall(category: PackCategory, manifest: PackManifest): Promise<void> {
  const zip = archivePath(category);
  const tempZip = `${zip}.${process.pid}.tmp`;
  const output = fs.createWriteStream(tempZip);
  const outputError = new Promise<never>((_, reject) => output.once("error", reject));
  // Attach a rejection handler immediately; the same promise is still raced below for propagation.
  void outputError.catch(() => undefined);
  try {
    for (const part of manifest.parts) {
      for await (const chunk of fs.createReadStream(path.join(partRoot(category), part.name), { highWaterMark: 1 << 20 })) {
        if (!output.write(chunk)) await Promise.race([new Promise<void>((resolve) => output.once("drain", resolve)), outputError]);
      }
    }
    await Promise.race([new Promise<void>((resolve, reject) => { output.once("error", reject); output.end(resolve); }), outputError]);
    const actual = await sha256(tempZip);
    if (actual !== manifest.zipSha256) throw new Error("the joined archive does not match its SHA-256 manifest");
    const archive = ZipFile.open(tempZip);
    try { validateArchive(category, archive); } finally { archive.close(); }
    // Close the previous archive before replacing it. Windows can keep an open file handle
    // from ZipFile and otherwise leave the old pack visible to subsequent reads.
    archives.get(category)?.close();
    archives.delete(category);
    fs.renameSync(tempZip, zip);
    // Cache paths are namespaced by the installed archive digest as a second line of defence:
    // even if Windows/Defender temporarily holds an old cache file open, the new pack cannot
    // accidentally serve bytes materialized from the previous version.
    fs.rmSync(path.join(packRoot(category), "cache"), { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    fs.rmSync(partRoot(category), { recursive: true, force: true });
    const installed: Installed = {
      category, version: manifest.version, files: manifest.files, bytes: manifest.zipBytes,
      zipSha256: manifest.zipSha256, installedAt: new Date().toISOString(),
    };
    const installedTemp = `${installedPath(category)}.${process.pid}.tmp`;
    fs.writeFileSync(installedTemp, JSON.stringify(installed));
    fs.renameSync(installedTemp, installedPath(category));
  } catch (error) {
    output.destroy();
    fs.rmSync(tempZip, { force: true });
    throw error;
  }
}

async function download(category: PackCategory): Promise<void> {
  const current = status(category);
  Object.assign(current, { running: true, phase: "manifest", part: 0, parts: 0, bytesDone: 0, bytesTotal: 0, error: null });
  state.set(category, current);
  try {
    fs.mkdirSync(partRoot(category), { recursive: true });
    const manifest = await readManifest(category);
    Object.assign(current, { phase: "parts", parts: manifest.parts.length, bytesTotal: manifest.zipBytes });
    for (const [i, part] of manifest.parts.entries()) {
      const file = path.join(partRoot(category), part.name);
      let valid = false;
      try { valid = fs.statSync(file).size === part.bytes && (await sha256(file)) === part.sha256; } catch { /* fetch this part */ }
      if (!valid) await fetchPart(category, part, file);
      current.part = i + 1;
      current.bytesDone += part.bytes;
    }
    current.phase = "joining";
    await joinAndInstall(category, manifest);
    Object.assign(current, { running: false, phase: "done", installed: true, version: manifest.version, files: manifest.files, bytes: manifest.zipBytes });
  } catch (error) {
    Object.assign(current, { running: false, phase: "failed", error: String((error as Error).message).slice(0, 300) });
  } finally {
    running.delete(category);
  }
}

/** Start one category without blocking the API response; concurrent clicks share that category's run. */
export function startPackDownload(categoryValue: string | null | undefined): PackStatus | null {
  const category = cleanCategory(categoryValue);
  if (!category) return null;
  const active = running.get(category);
  if (!active) running.set(category, download(category));
  return status(category);
}

function getZip(category: PackCategory): ZipFile | null {
  const cached = archives.get(category);
  if (cached) return cached;
  if (!readInstalled(category)) return null;
  let archive: ZipFile | null = null;
  try {
    archive = ZipFile.open(archivePath(category));
    validateArchive(category, archive);
    archives.set(category, archive);
    return archive;
  } catch {
    archive?.close();
    return null;
  }
}

/** Materialize a single allow-listed archive member, keeping the full category pack compressed on disk. */
export function packAssetFile(categoryValue: string, member: string): string | null {
  const category = cleanCategory(categoryValue);
  if (!category || !validEntry(member)) return null;
  const installed = readInstalled(category);
  if (!installed) return null;
  const archive = getZip(category);
  const entry = archive?.entry(member);
  if (!archive || !entry || entry.size < 1 || entry.size > MAX_ASSET_BYTES) return null;
  const cacheRoot = path.join(packRoot(category), "cache", installed.zipSha256);
  const target = path.join(cacheRoot, ...member.split("/"));
  const resolvedRoot = path.resolve(cacheRoot) + path.sep;
  if (!path.resolve(target).startsWith(resolvedRoot)) return null;
  try {
    if (fs.existsSync(target) && fs.statSync(target).size === entry.size) return target;
  } catch { /* rematerialize a missing or truncated cache file */ }
  try {
    const bytes = archive.read(member);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const temp = `${target}.${process.pid}.tmp`;
    fs.writeFileSync(temp, bytes);
    fs.renameSync(temp, target);
    return target;
  } catch {
    return null;
  }
}

export type PackTemplateIndex = {
  version: number;
  templates: { id: string; name: string; category: string; categoryLabel: string; archetype: string; file: string; bytes: number }[];
};
export function readTemplateIndex(): PackTemplateIndex | null {
  const indexFile = packAssetFile("templates", "index.json");
  if (!indexFile) return null;
  try {
    const index = JSON.parse(fs.readFileSync(indexFile, "utf8")) as PackTemplateIndex;
    return Number.isInteger(index.version) && Array.isArray(index.templates) ? index : null;
  } catch { return null; }
}
export function packTemplateFile(id: string): string | null {
  if (!/^[a-zA-Z0-9_-]{1,120}$/.test(id)) return null;
  const index = readTemplateIndex();
  const entry = index?.templates.find((template) => template.id === id);
  return entry && validEntry(entry.file) && entry.file.startsWith("templates/") ? packAssetFile("templates", entry.file) : null;
}

export function installedDanceCatalog(): unknown | null {
  const file = packAssetFile("dances", "dances/index.json");
  if (!file) return null;
  try {
    const dances = parseDanceCatalog(JSON.parse(fs.readFileSync(file, "utf8")) as unknown);
    return dances.length ? { version: 1, dances } : null;
  } catch { return null; }
}
