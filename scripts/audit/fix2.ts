import fs from "fs";
import { ensureIds } from "../../src/lib/server/api";
const p=JSON.parse(fs.readFileSync("/tmp/forgeui2.json","utf8"));
p.ast=ensureIds(p.ast);
fs.writeFileSync("/tmp/forgeui3.json",JSON.stringify(p));
console.log(JSON.stringify(p.ast.children[0].style).slice(0,200));
