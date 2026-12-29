import { TEMPLATE_CATALOG } from "../../src/lib/ast/templates/catalog";
import { buildCatalogTemplate } from "../../src/lib/ast/templates/loaders";
import { ELEMENTS } from "../../src/lib/ast/registry";
const miss: Record<string, Set<string>> = {}; let nodes=0, colors=new Map<string,number>();
function walk(n:any){ nodes++; const def=ELEMENTS[n.type]; if(!def) (miss["NODEF:"+n.type] ??= new Set()).add("-");
  for(const k of Object.keys(n.props||{})){ if(!def?.propFields.some(f=>f.key===k)) (miss[n.type] ??= new Set()).add(k); }
  for(const [k,v] of Object.entries(n.style||{})) if(/color|background|border/i.test(k) && typeof v==="string") for(const m of v.match(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g)||[]) colors.set(m,(colors.get(m)||0)+1);
  n.children.forEach(walk);}
for(const t of TEMPLATE_CATALOG){const a=await buildCatalogTemplate(t.id); if(a) walk(a);}
console.log(nodes, Object.fromEntries(Object.entries(miss).map(([k,v])=>[k,[...v]])), colors.size);
console.log(Object.keys(ELEMENTS).map(k=>k+":"+ELEMENTS[k].propFields.map(f=>f.key)).join(" | "));
