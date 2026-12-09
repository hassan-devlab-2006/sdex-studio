import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { pipeline } from "node:stream/promises";
import { CATALOG_META } from "../src/lib/ast/templates/catalog-meta.gen";
import { buildCatalogTemplate } from "../src/lib/ast/templates/loaders";

const OUT = path.resolve(process.env.ASSET_PACKS_OUT ?? "/tmp/sdex-asset-packs-v1");
const PROJECT_ROOT = process.cwd();
if (OUT === PROJECT_ROOT || OUT.startsWith(`${PROJECT_ROOT}${path.sep}`)) throw new Error("ASSET_PACKS_OUT must be outside the project so the release build cannot remove project files");
const WORK = path.join(OUT, "work");
const RELEASE = path.join(OUT, "release");
const PART_BYTES = Number(process.env.ASSET_PACK_PART_BYTES ?? 16 * 1024 * 1024);
if (!Number.isInteger(PART_BYTES) || PART_BYTES < 1_000_000 || PART_BYTES > 64_000_000) throw new Error("ASSET_PACK_PART_BYTES must be between 1 MB and 64 MB");
const CATEGORIES = ["templates", "company", "images", "characters", "dances"] as const;
type Category = (typeof CATEGORIES)[number];
const arg = (name: string): string | null => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? (process.argv[i + 1] ?? null) : null;
};
const only = arg("category");
if (only && !CATEGORIES.includes(only as Category)) throw new Error(`unknown category: ${only}`);
const limit = Number(arg("limit") ?? 0);
if (!Number.isInteger(limit) || limit < 0) throw new Error("--limit must be a non-negative integer");

function copyTree(from: string, to: string): number {
  if (!fs.existsSync(from)) throw new Error(`missing source directory: ${from}`);
  fs.mkdirSync(to, { recursive: true });
  let count = 0;
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const source = path.join(from, entry.name);
    const target = path.join(to, entry.name);
    if (entry.isDirectory()) count += copyTree(source, target);
    else if (entry.isFile()) { fs.copyFileSync(source, target); count += 1; }
  }
  return count;
}
async function digest(file: string): Promise<string> {
  const hash = createHash("sha256");
  await pipeline(fs.createReadStream(file), hash);
  return hash.digest("hex");
}
async function writeParts(category: Category, zipFile: string, files: number) {
  const size = fs.statSync(zipFile).size;
  const zipSha256 = await digest(zipFile);
  const parts: { name: string; bytes: number; sha256: string }[] = [];
  const input = fs.createReadStream(zipFile, { highWaterMark: 1 << 20 });
  let chunk = Buffer.allocUnsafe(PART_BYTES);
  let used = 0;
  let index = 1;
  const flush = async () => {
    if (!used) return;
    const name = `${category}-part-${String(index++).padStart(4, "0")}.bin`;
    const file = path.join(RELEASE, name);
    const bytes = chunk.subarray(0, used);
    fs.writeFileSync(file, bytes);
    parts.push({ name, bytes: used, sha256: await digest(file) });
    chunk = Buffer.allocUnsafe(PART_BYTES);
    used = 0;
  };
  for await (const data of input) {
    let offset = 0;
    const buf = data as Buffer;
    while (offset < buf.length) {
      const take = Math.min(PART_BYTES - used, buf.length - offset);
      buf.copy(chunk, used, offset, offset + take);
      used += take;
      offset += take;
      if (used === PART_BYTES) await flush();
    }
  }
  await flush();
  const manifest = { category, version: 1, files, zipBytes: size, zipSha256, parts };
  fs.writeFileSync(path.join(RELEASE, `${category}-manifest.json`), JSON.stringify(manifest, null, 2) + "\n");
  fs.rmSync(zipFile, { force: true });
  return { category, files, zipBytes: size, parts: parts.length, manifest: `${category}-manifest.json` };
}

fs.mkdirSync(OUT, { recursive: true });
fs.rmSync(WORK, { recursive: true, force: true });
fs.rmSync(RELEASE, { recursive: true, force: true });
fs.mkdirSync(WORK, { recursive: true });
fs.mkdirSync(RELEASE, { recursive: true });
const summary: unknown[] = [];

for (const category of CATEGORIES.filter((value) => !only || value === only)) {
  const stage = path.join(WORK, category);
  fs.mkdirSync(stage, { recursive: true });
  let files = 0;
  if (category === "templates") {
    fs.mkdirSync(path.join(stage, "templates"), { recursive: true });
    const entries = CATALOG_META.slice(0, limit || undefined);
    const index: { id: string; name: string; category: string; categoryLabel: string; archetype: string; file: string; bytes: number }[] = [];
    let failed = 0;
    for (const meta of entries) {
      const ast = await buildCatalogTemplate(meta.id);
      if (!ast) { failed += 1; console.log(`no template builder: ${meta.id}`); continue; }
      try {
        const body = JSON.stringify({ id: meta.id, name: meta.name, category: meta.category, archetype: meta.archetype, ast });
        const file = `templates/${meta.id}.json`;
        fs.writeFileSync(path.join(stage, file), body);
        index.push({ id: meta.id, name: meta.name, category: meta.category, categoryLabel: meta.categoryLabel, archetype: meta.archetype, file, bytes: Buffer.byteLength(body) });
      } catch (error) {
        failed += 1;
        console.log(`template failed: ${meta.id}: ${String((error as Error).message).slice(0, 120)}`);
      }
    }
    fs.writeFileSync(path.join(stage, "index.json"), JSON.stringify({ version: 1, built: new Date().toISOString(), templates: index }, null, 1));
    files = index.length + 1;
    console.log(`templates: ${index.length} built, ${failed} skipped, images intentionally not included`);
  } else if (category === "images") {
    files = copyTree("public/brandimg", path.join(stage, "brandimg"));
  } else if (category === "company") {
    files += copyTree("public/brandlogos", path.join(stage, "brandlogos"));
    files += copyTree("public/brandfonts", path.join(stage, "brandfonts"));
  } else if (category === "characters") {
    files += copyTree("public/characters", path.join(stage, "characters"));
    files += copyTree("public/mascots", path.join(stage, "mascots"));
    files += copyTree("public/emoji", path.join(stage, "emoji"));
  } else {
    const source = path.join("src", "lib", "mascot", "dances.json");
    const catalog = JSON.parse(fs.readFileSync(source, "utf8")) as { version: number; dances: unknown[] };
    if (catalog.version !== 1 || !Array.isArray(catalog.dances)) throw new Error("the dances catalogue is invalid");
    fs.mkdirSync(path.join(stage, "dances"), { recursive: true });
    fs.copyFileSync(source, path.join(stage, "dances", "index.json"));
    files = 1;
  }
  const archive = path.join(WORK, `${category}.zip`);
  execFileSync("zip", ["-q", "-r", "-0", archive, "."], { cwd: stage, stdio: "inherit" });
  fs.rmSync(stage, { recursive: true, force: true });
  summary.push(await writeParts(category, archive, files));
}

fs.writeFileSync(path.join(RELEASE, "README.txt"), [
  "SDEX Studio optional content packs",
  "Upload every file in this directory as a release asset under the asset-packs-v1 tag.",
  "The app downloads each category independently using its matching *-manifest.json and part files.",
  "Do not publish this release until rights and provenance for redistributed assets have been reviewed.",
  "",
].join("\n"));
fs.rmSync(WORK, { recursive: true, force: true });
console.log(JSON.stringify({ output: RELEASE, packs: summary }, null, 2));
