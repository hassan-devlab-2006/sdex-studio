import fs from "node:fs";
import path from "node:path";
import { seedProjects } from "../src/lib/ast/seed";
import { generateProjectFiles } from "../src/lib/codegen/react";

const projectIndex = Number(process.argv[2] ?? "0");
const outDir = process.argv[3] ?? "/tmp/export-test";
const projects = seedProjects();
const files = generateProjectFiles(projects[projectIndex]);
fs.rmSync(outDir, { recursive: true, force: true });
for (const file of files) {
  const target = path.join(outDir, file.path);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, file.content);
}
console.log(`wrote ${files.length} files to ${outDir}`);
