import { TEMPLATE_CATALOG } from "../../src/lib/ast/templates/catalog";
const seen = new Map<string, string[]>();
for (const t of TEMPLATE_CATALOG) {
  const key = t.category;
  if (!seen.has(key)) seen.set(key, []);
  const label = String(t.categoryLabel);
  if (!seen.get(key)!.includes(label)) seen.get(key)!.push(label);
}
for (const [k, v] of seen) console.log(k, "->", JSON.stringify(v));
