import fs from "fs"; import path from "path";
import { FAMILIES } from "../../src/factory/families/registry.gen";
import { generateProjectFiles } from "../../src/lib/codegen/react";
const want = process.argv[2];
for (const f of FAMILIES) {
  if (f.id !== want) continue;
  const [dom, list] = Object.entries(f.brands).filter(([, l]) => (l as any[]).length)[0] as any;
  const b = list[0];
  const files = generateProjectFiles({ id: "x", name: b.name, ast: f.build(b) } as any);
  const out = "/tmp/xf_" + f.id; fs.rmSync(out, { recursive: true, force: true });
  for (const x of files) { const p = path.join(out, x.path); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, x.content); }
  console.log(out, files.length, b.id);
}
