import fs from "fs"; import path from "path";
import { TEMPLATE_CATALOG } from "../../src/lib/ast/templates/catalog";
import { buildCatalogTemplate as req } from "../../src/lib/ast/templates/loaders";
import { generateProjectFiles } from "../../src/lib/codegen/react";
fs.rmSync("/tmp/er/p",{recursive:true,force:true});
for (const t of TEMPLATE_CATALOG){
  const files = generateProjectFiles({id:"x",name:t.name,ast:(await req(t.id))!} as any);
  for (const f of files){ const p=path.join("/tmp/er/p",t.id,f.path); fs.mkdirSync(path.dirname(p),{recursive:true}); fs.writeFileSync(p,f.content); }
}
console.log(TEMPLATE_CATALOG.length);
