import fs from "node:fs";
import path from "node:path";
import { FAMILIES } from "../src/factory/families/registry.gen";
import { generateProjectFiles } from "../src/lib/codegen/react";

const [famId, brandId, outDir] = process.argv.slice(2);
const fam = FAMILIES.find((f) => f.id === famId);
if (!fam) throw new Error("no family " + famId);
const brand = (Object.values(fam.brands).flat() as any[]).find((b) => b.id === brandId);
if (!brand) throw new Error("no brand " + brandId);
const ast = fam.build(brand);
const files = generateProjectFiles({ id: brandId, name: brand.name, ast } as never);
fs.rmSync(outDir, { recursive: true, force: true });
for (const file of files) {
  const target = path.join(outDir, file.path);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, file.content);
}
console.log(`wrote ${files.length} files to ${outDir}`);
