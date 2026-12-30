import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import JSZip from "jszip";
import { generateProjectFiles } from "../src/lib/codegen/react";
import { parseDanceCatalog, poseFor } from "../src/lib/mascot/motion";
import { serveOptionalAsset } from "../src/lib/server/optionalAssets";
import { ZipFile } from "../src/lib/server/zipread";

const builtIn = JSON.parse(fs.readFileSync("src/lib/mascot/dances.json", "utf8")) as unknown;
const dances = parseDanceCatalog(builtIn);
assert.equal(dances.length, 3, "all authored dances pass runtime validation");
assert.ok(poseFor("disco", 0.3, dances).y > 0.1, "the downloaded dance definition drives the shared pose evaluator");
assert.equal(parseDanceCatalog({ version: 1, dances: [{ id: "bad", label: "bad", duration: 1, tracks: { "__proto__": { wave: "sin", amplitude: 2 } } }] }).length, 0, "unknown pose keys are rejected");
assert.equal(parseDanceCatalog({ version: 1, dances: [{ id: "bad", label: "bad", duration: 1, tracks: { y: { wave: "code", amplitude: 2 } } }] }).length, 0, "unsupported waveforms are rejected");

function findEndOfCentralDirectory(bytes: Buffer): number {
  for (let index = bytes.length - 22; index >= 0; index -= 1) {
    if (bytes.readUInt32LE(index) === 0x06054b50) return index;
  }
  throw new Error("test zip is missing its end-of-central-directory record");
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sdex-packs-test-"));
try {
  const zip = new JSZip();
  zip.file("brandimg/sample.txt", "asset-data");
  zip.file("dances/index.json", JSON.stringify(builtIn));
  const archivePath = path.join(tmp, "sample.zip");
  fs.writeFileSync(archivePath, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  const archive = ZipFile.open(archivePath);
  try {
    assert.ok(archive.has("dances/index.json"));
    assert.equal(archive.read("brandimg/sample.txt").toString("utf8"), "asset-data");
    assert.ok(archive.names().includes("dances/index.json"));
  } finally { archive.close(); }

  const outsideDirectory = fs.readFileSync(archivePath);
  const directoryEnd = findEndOfCentralDirectory(outsideDirectory);
  outsideDirectory.writeUInt32LE(outsideDirectory.length + 128, directoryEnd + 16);
  const outsideDirectoryPath = path.join(tmp, "outside-directory.zip");
  fs.writeFileSync(outsideDirectoryPath, outsideDirectory);
  assert.throws(() => ZipFile.open(outsideDirectoryPath), /outside the zip file/);

  const bombZip = new JSZip();
  bombZip.file("payload.txt", "x".repeat(32_768));
  const bombBytes = Buffer.from(await bombZip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  const bombEnd = findEndOfCentralDirectory(bombBytes);
  const bombDirectory = bombBytes.readUInt32LE(bombEnd + 16);
  assert.equal(bombBytes.readUInt32LE(bombDirectory), 0x02014b50, "the generated test archive has a central-directory entry");
  bombBytes.writeUInt32LE(1, bombDirectory + 24);
  const bombPath = path.join(tmp, "inflated-size-mismatch.zip");
  fs.writeFileSync(bombPath, bombBytes);
  const bombArchive = ZipFile.open(bombPath);
  try {
    assert.throws(() => bombArchive.read("payload.txt"), "oversized inflate or a declared-size mismatch is rejected");
  } finally { bombArchive.close(); }

  const unsafe = serveOptionalAsset("brandimg", ["..", "secret.png"]);
  assert.equal(unsafe.status, 404, "asset endpoints reject traversal paths");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

const project = {
  id: "dance-export-test",
  name: "Dance export",
  ast: {
    id: "root", type: "Page", name: "Page", props: {}, style: {},
    children: [{ id: "character", type: "Character", name: "Character", props: { anim: "disco", danceJson: JSON.stringify(dances[0]) }, style: {}, children: [] }],
  },
} as never;
const generated = generateProjectFiles(project);
const mascot = generated.find((file) => file.path === "components/Mascot3D.tsx");
const motion = generated.find((file) => file.path === "components/motion.ts");
const danceCatalog = generated.find((file) => file.path === "public/dances/index.json");
assert.ok(mascot?.content.includes('from "./motion"'), "exported mascot uses a local motion module");
assert.ok(motion?.content.includes("export function poseFor"), "export includes its motion evaluator");
assert.ok(danceCatalog?.content.includes('"disco"'), "export includes a small dance catalogue");
assert.ok(generated.some((file) => file.language === "tsx" && file.content.includes("danceJson")), "the selected dance definition is embedded with the character props");

const installRoot = fs.mkdtempSync(path.join(os.tmpdir(), "sdex-pack-install-"));
const oldDataDir = process.env.FORGE_DATA_DIR;
const oldFetch = globalThis.fetch;
process.env.FORGE_DATA_DIR = path.join(installRoot, "data");
const assets = new Map<string, Buffer>();
const hash = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
async function addTestPack(category: "templates" | "dances" | "company" | "images" | "characters", entries: Record<string, string>, files: number, compression: "DEFLATE" | "STORE" = "DEFLATE") {
  const zip = new JSZip();
  for (const [name, body] of Object.entries(entries)) zip.file(name, body);
  const bytes = await zip.generateAsync({ type: "nodebuffer", compression });
  const name = `${category}-part-0001.bin`;
  assets.set(name, bytes);
  const manifest = { category, version: 1, files, zipBytes: bytes.length, zipSha256: hash(bytes), parts: [{ name, bytes: bytes.length, sha256: hash(bytes) }] };
  assets.set(`${category}-manifest.json`, Buffer.from(JSON.stringify(manifest)));
  return bytes.length;
}
const firstTemplateZipBytes = await addTestPack("templates", {
  "index.json": JSON.stringify({ version: 1, templates: [{ id: "hello", name: "Hello", category: "test", categoryLabel: "Test", archetype: "page", file: "templates/hello.json", bytes: 2 }] }),
  "templates/hello.json": JSON.stringify({ id: "hello", ast: { id: "root" } }),
}, 2, "STORE");
await addTestPack("dances", { "dances/index.json": JSON.stringify(builtIn) }, 1);
globalThis.fetch = (async (input: RequestInfo | URL) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const body = assets.get(path.basename(url.pathname));
  return body ? new Response(body) : new Response("not found", { status: 404 });
}) as typeof fetch;
try {
  const packs = await import("../src/lib/server/assetPacks");
  async function waitFor(category: "templates" | "dances") {
    for (let i = 0; i < 1000; i++) {
      const status = packs.packStatus(category)!;
      if (!status.running) return status;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    throw new Error(`${category} installation did not finish`);
  }
  packs.startPackDownload("templates");
  const templates = await waitFor("templates");
  assert.equal(templates.installed, true, "the templates category installs successfully");
  assert.equal(packs.readTemplateIndex()?.templates.length, 1);
  const cachedTemplate = packs.packTemplateFile("hello");
  assert.ok(cachedTemplate, "a template AST can be read from its installed pack");
  assert.match(fs.readFileSync(cachedTemplate, "utf8"), /"root"/, "the initial template is materialized in the category cache");
  assert.equal(packs.packStatus("images")?.installed, false, "installing templates does not install images");

  const replacementTemplateZipBytes = await addTestPack("templates", {
    "index.json": JSON.stringify({ version: 1, templates: [{ id: "hello", name: "Hello", category: "test", categoryLabel: "Test", archetype: "page", file: "templates/hello.json", bytes: 2 }] }),
    "templates/hello.json": JSON.stringify({ id: "hello", ast: { id: "next" } }),
  }, 2, "STORE");
  assert.equal(replacementTemplateZipBytes, firstTemplateZipBytes, "the replacement archive has the same byte size");
  packs.startPackDownload("templates");
  assert.equal((await waitFor("templates")).installed, true, "the updated template pack installs");
  const refreshedTemplate = packs.packTemplateFile("hello");
  assert.ok(refreshedTemplate);
  assert.notEqual(refreshedTemplate, cachedTemplate, "a replacement pack gets a new content-versioned cache path");
  assert.match(fs.readFileSync(refreshedTemplate, "utf8"), /"next"/, "same-size replacement content never reuses stale cached bytes");

  packs.startPackDownload("dances");
  const installedDances = await waitFor("dances");
  assert.equal(installedDances.installed, true, "the dances category installs separately");
  assert.equal((packs.installedDanceCatalog() as { dances: unknown[] }).dances.length, 3);

  await addTestPack("company", {
    "brandfonts/__pack_fixture__.woff2": "font-fixture",
    "brandlogos/__pack_fixture__.svg": "<svg>logo-fixture</svg>",
  }, 2);
  await addTestPack("images", { "brandimg/__pack_fixture__.png": "image-fixture" }, 1);
  await addTestPack("characters", {
    "characters/__pack_fixture__.svg": "<svg>character-fixture</svg>",
    "mascots/__pack_fixture__.png": "mascot-fixture",
    "emoji/__pack_fixture__.svg": "<svg>emoji-fixture</svg>",
  }, 3);

  for (const category of ["company", "images", "characters"] as const) {
    packs.startPackDownload(category);
    assert.equal((await waitFor(category)).installed, true, `${category} installs independently`);
  }
  const assetChecks = [
    ["brandfonts", "__pack_fixture__.woff2", "font/woff2", "font-fixture"],
    ["brandlogos", "__pack_fixture__.svg", "image/svg+xml", "<svg>logo-fixture</svg>"],
    ["brandimg", "__pack_fixture__.png", "image/png", "image-fixture"],
    ["characters", "__pack_fixture__.svg", "image/svg+xml", "<svg>character-fixture</svg>"],
    ["mascots", "__pack_fixture__.png", "image/png", "mascot-fixture"],
    ["emoji", "__pack_fixture__.svg", "image/svg+xml", "<svg>emoji-fixture</svg>"],
  ] as const;
  for (const [prefix, name, mime, expected] of assetChecks) {
    const response = serveOptionalAsset(prefix, [name]);
    assert.equal(response.status, 200, `${prefix} assets are served from the installed pack`);
    assert.equal(response.headers.get("content-type"), mime);
    assert.equal(await response.text(), expected);
  }
  assert.equal(serveOptionalAsset("brandfonts", ["__not_in_pack__.woff2"]).status, 404, "missing optional assets remain a clear not-found response");
} finally {
  globalThis.fetch = oldFetch;
  if (oldDataDir === undefined) delete process.env.FORGE_DATA_DIR;
  else process.env.FORGE_DATA_DIR = oldDataDir;
  fs.rmSync(installRoot, { recursive: true, force: true });
}

console.log("asset pack, dance, and export tests passed");
