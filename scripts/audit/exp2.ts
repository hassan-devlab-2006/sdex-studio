import fs from "fs"; import path from "path";
import { TEMPLATE_CATALOG } from "../../src/lib/ast/templates/catalog";
import { buildCatalogTemplate as req } from "../../src/lib/ast/templates/loaders";
import { generateProjectFiles } from "../../src/lib/codegen/react";
const id = process.argv[2];
if(!id){console.log(TEMPLATE_CATALOG.map(t=>t.id).join(" "));process.exit()}
const t = TEMPLATE_CATALOG.find(t=>t.id===id)!;
const files = generateProjectFiles({id:"x",name:t.name,ast:(await req(t.id))!} as any);
const out = "/tmp/exp_"+id; fs.rmSync(out,{recursive:true,force:true});
for (const f of files){ const p=path.join(out,f.path); fs.mkdirSync(path.dirname(p),{recursive:true}); fs.writeFileSync(p,f.content); }
console.log(out, files.map(f=>f.path).join(" "));
