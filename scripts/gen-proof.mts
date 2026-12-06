import { writeFileSync } from "node:fs";
import { prepareSite } from "../src/lib/ast/generate";
import { renderHtml } from "../src/lib/render-html";
import type { ForgeNode } from "../src/lib/ast/types";

const SUBJECTS = [
  { slug: "restaurant", name: "Salt & Ember", description: "a wood-fired restaurant in Hurghada serving the day's catch" },
  { slug: "portfolio", name: "Marta Vidal", description: "portfolio of a freelance graphic designer working on brand identities" },
  { slug: "docs", name: "Relay", description: "developer documentation for a webhook delivery API" },
];

const walk = (n: ForgeNode, fn: (n: ForgeNode) => void) => { fn(n); n.children.forEach((c) => walk(c, fn)); };

const report: any[] = [];
for (const subject of SUBJECTS) {
  const built = await prepareSite(subject);
  if (!built) throw new Error("no build for " + subject.name);
  const ast = built.ast;
  const r = built.report;

  const sectionCounts: Record<string, number> = {};
  ast.children.forEach((c) => { const k = c.name.replace(/\s*\d+$/, ""); sectionCounts[k] = (sectionCounts[k] ?? 0) + 1; });
  const repeats = Object.entries(sectionCounts).filter(([, c]) => c > 2).map(([k, c]) => k + " x" + c);

  const html = renderHtml(ast, subject.name);
  writeFileSync("/downloads/gen/" + subject.slug + ".html", html);

  const h1 = (html.match(/<h1[ >]/g) ?? []).length;
  const imgs = (html.match(/\/brandimg\//g) ?? []).length;
  const skeleton = ast.children
    .map((c) => c.type + ":" + c.name.replace(/\s*\d+$/, "") + "[" + c.children.map((k) => k.name.replace(/\s*\d+$/, "")).slice(0, 4).join(",") + "]")
    .join(" > ");

  report.push({ slug: subject.slug, archetype: r.archetype, template: r.templateId, brand: r.brand, headline: r.headline, h1InDom: h1, imageRefs: imgs, repeats, skeleton, htmlBytes: html.length });
}
const skeletons = new Set(report.map((x) => x.skeleton));
writeFileSync("/downloads/gen/report.json", JSON.stringify({ report, distinctSkeletons: skeletons.size }, null, 1));
console.log(JSON.stringify({ builds: report.map((x) => ({ slug: x.slug, archetype: x.archetype, template: x.template, h1InDom: x.h1InDom, imageRefs: x.imageRefs, repeats: x.repeats, bytes: x.htmlBytes })), distinctSkeletons: skeletons.size }, null, 1));
if (report.some((x) => x.h1InDom !== 1)) throw new Error("a build does not render exactly one h1");
if (report.some((x) => x.imageRefs === 0)) throw new Error("a build renders zero images");
if (report.some((x) => x.repeats.length)) throw new Error("a build repeats a section type more than twice");
if (skeletons.size !== report.length) throw new Error("two builds share a skeleton");
