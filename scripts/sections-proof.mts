import { existsSync, writeFileSync } from "node:fs";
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

const screensOf = (root: ForgeNode): string[] => {
  const out: string[] = [];
  const walk = (n: ForgeNode) => {
    for (const c of n.children) {
      const vs = String(c.props.view ?? "").split("|").map((x) => x.trim()).filter(Boolean);
      for (const v of vs) if (!out.includes(v)) out.push(v);
      if (!vs.length) walk(c);
    }
  };
  walk(root);
  return out;
};

/** Every link in the tree, and where it points. */
const linksOf = (root: ForgeNode): { from: string; to: string }[] => {
  const out: { from: string; to: string }[] = [];
  const walk = (n: ForgeNode) => {
    const to = String(n.props.go ?? "").split("|")[0].trim();
    if (to) out.push({ from: String(n.props.text ?? n.name), to });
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

const PLACEHOLDER = /\b(lorem|ipsum|dolor sit|placeholder|todo|tbd|xxx|coming soon|undefined|null|sample text|example text|insert )\b/i;

/**
 * A page is complete when every section carries prose under its heading, no placeholder text survives, and
 * no sentence is printed twice on the same page. These are the rules that make "a whole page" mean something
 * a person would accept, not just a page that exists.
 */
const completenessOf = (root: ForgeNode, page: string): string[] => {
  const out: string[] = [];
  const pageSections = root.children.filter((c) => {
    const vs = String(c.props.view ?? "").split("|").map((x) => x.trim()).filter(Boolean);
    return !vs.length || vs.includes(page);
  });
  const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
  const sentences = (t: string) => t.split(/(?<=[.!?])\s+/).map((x) => x.replace(/[^A-Za-z0-9 ]/g, " ").replace(/\s+/g, " ").trim().toLowerCase()).filter((x) => x.split(" ").length >= 6); // a short label is not a sentence
  const printed = new Map<string, string>();

  for (const sec of pageSections) {
    // The nav and the footer are shared chrome: they repeat on every page on purpose, so they are held to the
    // placeholder rule only, not to the once-per-page rule.
    const chrome = /^(nav|footer)$/i.test(sec.name);
    let body = 0;
    let heads = 0;
    let images = 0;
    const walk = (n: ForgeNode, inCode: boolean) => {
      const code = inCode || /mono/i.test(String(n.style?.fontFamily ?? ""));
      if (n.type === "Image") images += 1;
      if (n.type === "Heading" || n.type === "Text") {
        const t = String(n.props.text ?? "").trim();
        if (!t) {
          if (!code) out.push(`${page}/${sec.name}: an empty ${n.type.toLowerCase()}`);
        } else if (n.type === "Heading") {
          heads += words(t);
        } else {
          body += words(t);
          if (PLACEHOLDER.test(t)) out.push(`${page}/${sec.name}: placeholder text "${t.slice(0, 40)}"`);
          for (const sent of chrome ? [] : sentences(t)) {
            const first = printed.get(sent);
            if (first === undefined) printed.set(sent, t.slice(0, 60));
            else out.push(`${page}: the same sentence is printed twice ("${first.slice(0, 50)}...")`);
          }
        }
      }
      n.children.forEach((c) => walk(c, code));
    };
    walk(sec, false);
    if (chrome) continue;
    if (heads && body < 8 && images === 0) out.push(`${page}/${sec.name}: a heading with ${body} words under it`);
    if (!heads && body < 4 && images === 0) out.push(`${page}/${sec.name}: ${body} words and no picture, which is a blank section`);
  }
  // A phrase can be repeated without the whole sentence repeating ("the counter is kept for walk-ins" inside
  // three different sentences). Six words in a row, twice on one page, is a repetition a reader notices.
  const stream: string[] = [];
  for (const sec of pageSections) {
    if (/^(nav|footer)$/i.test(sec.name)) continue;
    const walk = (n: ForgeNode) => {
      // Button labels are UI, not prose: a page is allowed to offer the same two actions in its hero and in
      // the closing band.
      if (/^button$/i.test(n.name)) return;
      const t = String(n.props.text ?? "").trim();
      if (t) stream.push(...t.replace(/[^A-Za-z0-9 ]/g, " ").toLowerCase().split(/\s+/).filter(Boolean));
      n.children.forEach(walk);
    };
    walk(sec);
  }
  const seen = new Map<string, number>();
  for (let i = 0; i + 6 <= stream.length; i++) {
    const key = stream.slice(i, i + 6).join(" ");
    const n = (seen.get(key) ?? 0) + 1;
    seen.set(key, n);
    if (n === 2) out.push(`${page}: the phrase "${key}" appears twice on the page`);
  }
  return out;
};

const rows: any[] = [];
const problems: string[] = [];

for (const subject of SUBJECTS) {
  const { ast, report } = composeSite(subject);
  const pages = screensOf(ast);
  const links = linksOf(ast);
  const pageIds = new Set(pages);

  // 1. Every link resolves to a page that exists.
  for (const l of links) {
    if (!pageIds.has(l.to)) problems.push(`${subject.slug}: link "${l.from}" points at "${l.to}", which is not a page (${pages.join(", ")})`);
  }
  // 2. Every page is in the nav, so every page is reachable from every page.
  const nav = ast.children.find((c) => /^nav$/i.test(c.name));
  const navTargets = new Set(nav ? linksOf(nav).map((l) => l.to) : []);
  for (const p of pages) if (!navTargets.has(p)) problems.push(`${subject.slug}: page "${p}" is not in the nav`);
  // 3. The nav is shared chrome: no view prop, so it renders on every page.
  if (nav && nav.props.view) problems.push(`${subject.slug}: the nav is scoped to a screen, so other pages lose navigation`);

  const pageRows: any[] = [];
  for (const page of pages) {
    const html = renderHtml(ast, subject.name, page);
    writeFileSync(`/downloads/gen/${subject.slug}-${page}.html`, html);
    const h1 = (html.match(/<h1[ >]/g) ?? []).length;
    const imgs = (html.match(/\/brandimg\//g) ?? []).length;
    const srcs = [...html.matchAll(/\/brandimg\/[^"')]+/g)].map((m) => m[0]);
    const dupes = [...new Set(srcs.filter((s, i) => srcs.indexOf(s) !== i))];
    const words = html.replace(/<[^>]+>/g, " ").split(/\s+/).filter((w) => /[a-z]{2}/i.test(w)).length;
    const sections = ast.children.filter((c) => String(c.props.view ?? "").split("|").includes(page)).length;
    const own = stringsOf(ast);
    let worst = { id: "", ratio: 0 };
    for (const tpl of templateStrings) {
      let shared = 0;
      for (const s of own) if (tpl.set.has(s)) shared += 1;
      const ratio = own.size ? shared / own.size : 0;
      if (ratio > worst.ratio) worst = { id: tpl.id, ratio };
    }
    pageRows.push({ page, h1, images: imgs, sections, words, duplicatePhotos: dupes, worstOverlap: Number(worst.ratio.toFixed(3)), worstTemplate: worst.id });

    if (h1 !== 1) problems.push(`${subject.slug}/${page}: renders ${h1} h1 elements, not one`);
    if (sections < 2) problems.push(`${subject.slug}/${page}: only ${sections} sections, which is not a page`);
    if (words < 60) problems.push(`${subject.slug}/${page}: ${words} words, which reads as an empty page`);
    if (dupes.length) problems.push(`${subject.slug}/${page}: the same photograph appears twice (${dupes.join(", ")})`);
    for (const src of srcs) if (!existsSync("public" + src)) problems.push(`${subject.slug}/${page}: image ${src} does not exist on disk`);
    if (!["docs", "product"].includes(report.archetype) && imgs === 0 && page !== "contact" && page !== "changelog" && page !== "pricing" && page !== "membership") problems.push(`${subject.slug}/${page}: no photograph`);
    if (worst.ratio > 0.2) problems.push(`${subject.slug}/${page}: shares ${worst.ratio} of its strings with template ${worst.id}`);
    for (const p of completenessOf(ast, page)) problems.push(`${subject.slug}/${p}`);
  }

  rows.push({ slug: subject.slug, archetype: report.archetype, brand: report.brand, pages, links: links.length, images: report.images, strings: report.strings, design: report.design, pageRows });
}

writeFileSync("/downloads/gen/report.json", JSON.stringify(rows, null, 1));
console.log(JSON.stringify(rows.map(({ design, ...r }) => r), null, 1));

if (rows.some((r) => r.pages.length < 4)) throw new Error("a build has fewer than four pages");
if (rows.some((r) => r.links < r.pages.length)) throw new Error("a build has fewer links than pages: some page is unreachable");
const designs = new Set(rows.map((r) => JSON.stringify(r.design)));
if (designs.size !== rows.length) throw new Error("two builds share a design direction");
if (problems.length) {
  console.error("\nPROBLEMS\n" + problems.join("\n"));
  throw new Error(`${problems.length} problem(s)`);
}
console.log("\nall rules pass: every link resolves, every page has one h1 and real copy, no page repeats a photograph");
