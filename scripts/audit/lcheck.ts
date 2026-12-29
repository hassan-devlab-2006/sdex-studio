import { TEMPLATE_CATALOG } from "../../src/lib/ast/templates/catalog";
const long = TEMPLATE_CATALOG.filter(t => String(t.categoryLabel ?? "").length > 12 || /undefined/.test(String(t.categoryLabel)));
console.log("total", TEMPLATE_CATALOG.length, "long/undefined labels", long.length);
const seen = new Set<string>();
for (const t of long) { const k = String(t.categoryLabel); if (!seen.has(k)) { seen.add(k); console.log(" ", k, "<-", t.id); } }
