import { readFileSync, writeFileSync } from "node:fs";
import { configurePartsLoader } from "../src/lib/ast/pieces/index";
import { composeFromParts } from "../src/lib/ast/compose-parts";
import { TEMPLATE_CATALOG } from "../src/lib/ast/templates/catalog";
import { buildCatalogTemplate } from "../src/lib/ast/templates/loaders";
import { renderHtml } from "../src/lib/render-html";
import type { ForgeNode } from "../src/lib/ast/types";

configurePartsLoader(async (kindId) => JSON.parse(readFileSync("public/parts/" + kindId + ".json", "utf8")));

const SUBJECTS = [
  { slug: "restaurant", name: "Salt & Ember", description: "a wood-fired restaurant in Hurghada serving the day's catch" },
  { slug: "portfolio", name: "Marta Vidal", description: "portfolio of a freelance graphic designer working on brand identities" },
  { slug: "docs", name: "Relay", description: "developer documentation for a webhook delivery API" },
];

const stringsOf = (root: ForgeNode): Set<string> => {
  const out = new Set<string>();
  const walk = (n: ForgeNode) => {
    const t = String(n.props.text ?? "").trim();
    if (t.length > 3) out.add(t.toLowerCase());
    n.children.forEach(walk);
  };
  walk(root);
  return out;
};

// Every string in every catalogue template, built once.
const templateStrings: { id: string; set: Set<string> }[] = [];
for (const meta of TEMPLATE_CATALOG) {
  const tree = await buildCatalogTemplate(meta.id).catch(() => null);
  if (tree) templateStrings.push({ id: meta.id, set: stringsOf(tree) });
}
console.log("templates compared:", templateStrings.length);

const report: any[] = [];
for (const subject of SUBJECTS) {
  const built = await composeFromParts(subject);
  if (!built) throw new Error("no compose for " + subject.name);
  const own = stringsOf(built.ast);
  let worst = { id: "", ratio: 0, shared: 0 };
  for (const t of templateStrings) {
    let shared = 0;
    for (const s of own) if (t.set.has(s)) shared += 1;
    const ratio = own.size ? shared / own.size : 0;
    if (ratio > worst.ratio) worst = { id: t.id, ratio, shared };
  }
  const html = renderHtml(built.ast, subject.name);
  writeFileSync("/downloads/gen/" + subject.slug + ".html", html);
  const h1 = (html.match(/<h1[ >]/g) ?? []).length;
  const imgs = (html.match(/\/brandimg\//g) ?? []).length;
  report.push({
    slug: subject.slug,
    archetype: built.report.archetype,
    brand: built.report.brand,
    sections: built.report.sections.map((s) => s.role + ":" + s.kind + ":" + s.piece).join(" | "),
    design: built.report.design,
    h1InDom: h1,
    imageRefs: imgs,
    ownStrings: own.size,
    worstOverlap: Number(worst.ratio.toFixed(3)),
    worstTemplate: worst.id,
    bytes: html.length,
  });
}

writeFileSync("/downloads/gen/report.json", JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
if (report.some((r) => r.h1InDom !== 1)) throw new Error("a build does not render exactly one h1");
if (report.some((r) => r.imageRefs === 0)) throw new Error("a build renders zero images");
if (report.some((r) => r.worstOverlap > 0.2)) throw new Error("a build shares more than a fifth of its strings with one template");
const designs = new Set(report.map((r) => JSON.stringify(r.design)));
if (designs.size !== report.length) throw new Error("two builds share a design direction");
