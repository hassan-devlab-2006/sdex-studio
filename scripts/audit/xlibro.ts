import { TEMPLATE_CATALOG } from "../../src/lib/ast/templates/catalog";
import { buildCatalogTemplate as req } from "../../src/lib/ast/templates/loaders";
import type { ForgeNode } from "../../src/lib/ast/types";
const sig = (n: ForgeNode): string => n.type + "|" + n.name + "|" + JSON.stringify(n.props) + "|" + JSON.stringify(n.style) + "(" + n.children.map(sig).join(",") + ")";
let bad = 0;
for (const t of TEMPLATE_CATALOG) {
  const a = (await req(t.id))!; const before = sig(a);
  // a user "edits": change every text, drop every image src, remove all children of the page
  const walk = (n: ForgeNode) => { n.props.text = "EDITED"; if (n.props.src) n.props.src = ""; n.style.background = "#000"; n.children.forEach(walk); };
  walk(a); a.children.length = 0;
  const b = (await req(t.id))!; const after = sig(b);
  if (before !== after) { bad++; console.log("SHARED STATE LEAK", t.id); }
}
console.log(`${TEMPLATE_CATALOG.length} library templates: edited a copy of each, rebuilt: ${bad} changed`);
process.exit(bad ? 1 : 0);
