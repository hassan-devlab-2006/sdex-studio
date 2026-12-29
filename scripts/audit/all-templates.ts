import { TEMPLATE_CATALOG } from "../../src/lib/ast/templates/catalog";
import { buildCatalogTemplate } from "../../src/lib/ast/templates/loaders";
async function main() {
  let ok = 0; const bad: string[] = [];
  for (const t of TEMPLATE_CATALOG) {
    const id = (t as { id: string }).id;
    try {
      const ast = await buildCatalogTemplate(id);
      if (ast) ok++; else bad.push(id + ":null");
    } catch (e) { bad.push(id + ":" + String(e).slice(0, 80)); }
  }
  console.log(`OK ${ok}/${TEMPLATE_CATALOG.length}`);
  if (bad.length) console.log("FAIL:", bad.join(" | "));
}
main();
