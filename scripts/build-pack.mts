/**
 * Builds the template pack the app downloads instead of shipping.
 *
 * The templates are code, not data: each one is a build function that returns an AST. So the pack
 * is made by running every builder once and writing what it produced, together with the images the
 * ASTs point at, and an index the app reads to know what it just installed.
 *
 *   npx tsx scripts/build-pack.mts            # every catalogue entry
 *   npx tsx scripts/build-pack.mts --only cafes --limit 5
 */
import fs from "node:fs";
import path from "node:path";
import { CATALOG_META } from "../src/lib/ast/templates/catalog-meta.gen";
import { loadTemplateBuild } from "../src/lib/ast/templates/loaders";

const arg = (name: string): string | null => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? (process.argv[i + 1] ?? null) : null;
};
const only = arg("only");
const limit = Number(arg("limit") ?? 0);

const OUT = process.env.PACK_OUT ?? "/tmp/pack";
const IMG_ROOT = "public";

const imagesIn = (node: unknown, found: Set<string>): void => {
  if (!node || typeof node !== "object") return;
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    if (typeof value === "string" && value.startsWith("/brandimg/")) found.add(value);
    else if (key === "props" || key === "style" || key === "children") imagesIn(value, found);
  }
  if (Array.isArray(node)) for (const item of node) imagesIn(item, found);
};

const entries = CATALOG_META.filter((m) => (only ? m.category === only : true)).slice(0, limit || undefined);
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, "templates"), { recursive: true });
fs.mkdirSync(path.join(OUT, "images"), { recursive: true });

const images = new Set<string>();
const index: { id: string; name: string; category: string; categoryLabel: string; archetype: string; file: string; bytes: number }[] = [];
let failed = 0;

for (const meta of entries) {
  const build = await loadTemplateBuild(meta.id);
  if (!build) {
    failed += 1;
    console.log(`no builder: ${meta.id}`);
    continue;
  }
  let ast: unknown;
  try {
    ast = build();
  } catch (error) {
    failed += 1;
    console.log(`threw: ${meta.id} ${String((error as Error).message).slice(0, 120)}`);
    continue;
  }
  imagesIn(ast, images);
  const file = `templates/${meta.id}.json`;
  const body = JSON.stringify({ id: meta.id, name: meta.name, category: meta.category, archetype: meta.archetype, ast });
  fs.writeFileSync(path.join(OUT, file), body);
  index.push({ id: meta.id, name: meta.name, category: meta.category, categoryLabel: meta.categoryLabel, archetype: meta.archetype, file, bytes: Buffer.byteLength(body) });
}

let imageBytes = 0;
let missing = 0;
for (const url of images) {
  const from = path.join(IMG_ROOT, url);
  if (!fs.existsSync(from)) {
    missing += 1;
    continue;
  }
  const to = path.join(OUT, "images", url.replace("/brandimg/", ""));
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  imageBytes += fs.statSync(to).size;
}

fs.writeFileSync(path.join(OUT, "index.json"), JSON.stringify({ version: 1, built: new Date().toISOString(), templates: index }, null, 1));
const templateBytes = index.reduce((n, t) => n + t.bytes, 0);
console.log(JSON.stringify({ out: OUT, templates: index.length, failed, templatesMB: +(templateBytes / 1048576).toFixed(1), images: images.size, missingImages: missing, imagesMB: +(imageBytes / 1048576).toFixed(1) }, null, 1));
