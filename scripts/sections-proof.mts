import { readFileSync, writeFileSync } from "node:fs";
import { composeSite } from "../src/lib/ast/compose-sections";
import { TEMPLATE_CATALOG } from "../src/lib/ast/templates/catalog";
import { buildCatalogTemplate } from "../src/lib/ast/templates/loaders";
import { renderHtml } from "../src/lib/render-html";
import type { ForgeNode } from "../src/lib/ast/types";

const SUBJECTS = [
  { slug: "restaurant", name: "Salt & Ember", description: "a wood-fired restaurant in Hurghada serving the day's catch" },
  { slug: "portfolio", name: "Marta Vidal", description: "portfolio of a freelance graphic designer working on brand identities" },
  { slug: "docs", name: "Relay", description: "developer documentation for a webhook delivery API" },
];

const stringsOf = (root: ForgeNode): Set<string> => {
  const out = new Set<string>();
  const walk = (n: ForgeNode) => {
    const s = String(n.props.text ?? "").trim().toLowerCase();
    if (s.length > 3) out.add(s);
    n.children.forEach(walk);
  };
  walk(root);
  return out;
};

const templateStrings: { id: string; brandTokens: string[]; set: Set<string> }[] = [];
for (const meta of TEMPLATE_CATALOG) {
  const tree = await buildCatalogTemplate(meta.id).catch(() => null);
  if (!tree) continue;
  const tokens = meta.name.replace(/\([^)]*\)/g, " ").split(/[^A-Za-z0-9]+/).filter((w) => w.length > 2 && !/^(web|app|home|menu|site|the|and)$/i.test(w));
  templateStrings.push({ id: meta.id, brandTokens: tokens, set: stringsOf(tree) });
}
console.log("templates compared:", templateStrings.length);

const rows: any[] = [];
for (const subject of SUBJECTS) {
  const { ast, report } = composeSite(subject);
  const own = stringsOf(ast);
  let worst = { id: "", ratio: 0 };
  for (const tpl of templateStrings) {
    let shared = 0;
    for (const s of own) if (tpl.set.has(s)) shared += 1;
    const ratio = own.size ? shared / own.size : 0;
    if (ratio > worst.ratio) worst = { id: tpl.id, ratio };
  }
  const html = renderHtml(ast, subject.name);
  writeFileSync("/downloads/gen/" + subject.slug + ".html", html);
  const h1 = (html.match(/<h1[ >]/g) ?? []).length;
  const imgs = (html.match(/\/brandimg\//g) ?? []).length;
  const sectionCounts: Record<string, number> = {};
  ast.children.forEach((c) => { const k = c.name.replace(/\s*\d+$/, ""); sectionCounts[k] = (sectionCounts[k] ?? 0) + 1; });
  const repeated = Object.entries(sectionCounts).filter(([, n]) => n > 2).map(([k, n]) => k + " x" + n);
  const leakedBrands = templateStrings.flatMap((tpl) => tpl.brandTokens.filter((tok) => html.toLowerCase().includes(tok.toLowerCase()))).slice(0, 8);
  rows.push({ slug: subject.slug, archetype: report.archetype, brand: report.brand, sections: report.sections.join(" > "), h1InDom: h1, imageRefs: imgs, repeated, worstOverlap: Number(worst.ratio.toFixed(3)), worstTemplate: worst.id, ownStrings: own.size, leakedBrandTokens: leakedBrands, design: report.design, bytes: html.length });
}

writeFileSync("/downloads/gen/report.json", JSON.stringify(rows, null, 1));
console.log(JSON.stringify(rows.map(({ design, ...r }) => r), null, 1));
if (rows.some((r) => r.h1InDom !== 1)) throw new Error("a build does not render exactly one h1");
if (rows.some((r) => !["docs", "product"].includes(r.archetype) && r.imageRefs < 3)) throw new Error("a build renders fewer than three images");
if (rows.some((r) => r.repeated.length)) throw new Error("a build repeats a section type more than twice");
if (rows.some((r) => r.worstOverlap > 0.2)) throw new Error("a build shares more than a fifth of its strings with one template");
const designs = new Set(rows.map((r) => JSON.stringify(r.design)));
if (designs.size !== rows.length) throw new Error("two builds share a design direction");
