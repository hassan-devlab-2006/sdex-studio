import { TEMPLATE_CATALOG } from "../../src/lib/ast/templates/catalog";
import { buildCatalogTemplate as req } from "../../src/lib/ast/templates/loaders";
for(const t of TEMPLATE_CATALOG){const r:any=(await req(t.id))!;let img=0,txt=0,box=0,emoji=0;const w=(n:any)=>{if(n.type==="Image")img++;if(n.type==="Text")txt++;if(n.type==="Box"&&n.style?.backgroundImage)box++;if(n.type==="Text"&&/[\u{1F300}-\u{1FAFF}]/u.test(n.props?.text||""))emoji++;(n.children||[]).forEach(w)};w(r);
console.log(t.id.padEnd(26),t.category.padEnd(12),"Image",img,"bgImg",box,"emoji-text",emoji,"text",txt)}
