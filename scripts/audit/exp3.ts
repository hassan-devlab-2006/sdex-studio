import fs from "fs"; import path from "path";
import { generateProjectFiles } from "../../src/lib/codegen/react";
const p=JSON.parse(fs.readFileSync("/tmp/forgeui3.json","utf8"));
const files=generateProjectFiles({id:p.id,name:p.name,ast:p.ast} as any);
const out="/tmp/exp_fg"; fs.rmSync(out,{recursive:true,force:true});
for (const f of files){const q=path.join(out,f.path);fs.mkdirSync(path.dirname(q),{recursive:true});fs.writeFileSync(q,f.content)}
console.log(files.length,files.map(f=>f.path).join(" "));
const all=files.map(f=>f.content).join("\n");
console.log("onClick",(all.match(/onClick/g)||[]).length,"Link",(all.match(/<Link/g)||[]).length,"hidden=",(all.match(/hidden=\{/g)||[]).length,"onChange",(all.match(/onChange/g)||[]).length);
