import fs from "fs"; import path from "path";
import { generateProjectFiles } from "../../src/lib/codegen/react";
const proj = JSON.parse(fs.readFileSync("/tmp/demo_project.json","utf8"));
const files = generateProjectFiles(proj);
const out = "/tmp/exported";
fs.rmSync(out,{recursive:true,force:true});
for (const f of files){ const p=path.join(out,f.path); fs.mkdirSync(path.dirname(p),{recursive:true}); fs.writeFileSync(p,f.content); }
console.log(files.map(f=>f.path+" "+f.content.split("\n").length).join("\n"));
