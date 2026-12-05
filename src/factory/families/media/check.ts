/**
 * MEDIA family check + export. Usage:
 *   npx tsx src/factory/families/media/check.ts brands/media/spotify.json [outDir]
 * Validates the brand JSON (ajv), builds the site, checks links/images, writes a clean export.
 */
import fs from "node:fs";
import path from "node:path";
import Ajv from "ajv";
import type { ForgeNode } from "../../../lib/ast/types";
import { generateProjectFiles } from "../../../lib/codegen/react";
import { mediaSite } from "./gen";
import type { MediaBrand } from "./schema";

const brandPath = process.argv[2] ?? "brands/media/spotify.json";
const outDir = process.argv[3] ?? "/tmp/media-export";
const brand = JSON.parse(fs.readFileSync(brandPath, "utf-8")) as MediaBrand;

const schema = JSON.parse(fs.readFileSync(path.join(__dirname, "brand.schema.json"), "utf-8"));
const ajv = new Ajv({ allErrors: true });
const valid = ajv.validate(schema, brand);
if (!valid) {
  console.error("SCHEMA FAIL");
  for (const e of ajv.errors ?? []) console.error(" ", e.instancePath || "(root)", e.message);
  process.exit(1);
}
console.log("schema: OK");

const ast = mediaSite(brand);
const views = new Set<string>();
const gos: string[] = [];
const images: string[] = [];
let nodes = 0;
(function walk(node: ForgeNode) {
  nodes++;
  if (node.props.view) node.props.view.split("|").forEach((v) => /^[a-z0-9-]+$/.test(v) && views.add(v));
  if (node.props.go) gos.push(node.props.go);
  if (node.type === "Image" && node.props.src?.startsWith("/brand")) images.push(node.props.src);
  node.children.forEach(walk);
})(ast);

const badGo = gos.filter((g) => !views.has(g));
if (badGo.length) { console.error("DEAD LINKS:", [...new Set(badGo)].join(", ")); process.exit(1); }
const missingImg = images.filter((src) => !fs.existsSync(path.join(process.cwd(), "public", src)));
if (missingImg.length) { console.error("MISSING IMAGES:", missingImg.join(", ")); process.exit(1); }

console.log(`ast: ${nodes} nodes, views: ${[...views].join(", ")}`);
console.log(`links: ${gos.length} (all resolve), images: ${images.length} (all cached)`);

const files = generateProjectFiles({ id: brand.id, name: brand.name, ast });
fs.rmSync(outDir, { recursive: true, force: true });
for (const f of files) {
  const target = path.join(outDir, f.path);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, f.content);
}
console.log(`export: ${files.length} files -> ${outDir}`);
