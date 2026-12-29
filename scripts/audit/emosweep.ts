import fs from "fs";
import { TEMPLATE_CATALOG } from "../../src/lib/ast/templates/catalog";
import { buildCatalogTemplate as req } from "../../src/lib/ast/templates/loaders";
const have = new Set(fs.readdirSync("public/emoji"));
const missing = new Map<string, string[]>();
let refs = 0, brokenTpl = 0;
for (const t of TEMPLATE_CATALOG) {
  let ast: any; try { ast = (await req(t.id))!; } catch { continue; }
  const seen: string[] = [];
  const walk = (n: any) => {
    const src = n?.props?.src;
    if (typeof src === "string" && src.startsWith("/emoji/")) {
      refs++; const f = src.replace("/emoji/", ""); seen.push(f);
      if (!have.has(f)) missing.set(f, [...(missing.get(f) ?? []), t.id]);
    }
    for (const c of n?.children ?? []) walk(c);
  };
  walk(ast);
  if (seen.some(f => !have.has(f))) brokenTpl++;
}
console.log("templates:", TEMPLATE_CATALOG.length, "emoji refs:", refs, "missing files:", missing.size, "templates affected:", brokenTpl);
for (const [f, t] of [...missing]) console.log("MISSING", f, t.slice(0, 3).join(","));
