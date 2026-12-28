/**
 * CSS isolation between the sites on one canvas.
 *
 * A section dragged out of another project brings its own rules. Those rules must reach that section
 * and nothing else, they must lose to the site they land in, and their left/right spacing must follow
 * the reading direction. Everything here is the string-in, string-out part of that: what the browser
 * does with the result is the visual pass.
 */

import assert from "node:assert/strict";
import {
  isolateImportedStylesheet,
  importedStyleSheets,
  layerNameFor,
  sanitizeLayerName,
  scopeCssToProject,
  sourceScopeId,
  stampImported,
  toLogicalCssProperties,
} from "../src/lib/editor/styleIsolation";
import { sanitizeNode } from "../src/lib/ast/validate";
import { prepareCrossProjectDrop } from "../src/lib/editor/dragSession";
import type { ForgeNode } from "../src/lib/ast/types";

let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed += 1;
  console.log("ok  ", name);
};

const leaf = (id: string, text = id): ForgeNode => ({ id, type: "Text", name: id, props: { text }, style: {}, children: [] });

t("a layer name is one the CSS grammar accepts, from whatever the project id is", () => {
  assert.equal(sanitizeLayerName("proj_AbC-12"), "proj_abc-12");
  assert.equal(sanitizeLayerName("  Site A  "), "site-a");
  assert.equal(sanitizeLayerName("***"), "sdex-imported");
  assert.equal(layerNameFor("proj_9f2"), "sdex-src-proj_9f2");
  assert.equal(sourceScopeId("proj_9f2"), "proj_9f2");
});

t("a rule is scoped to the project it came from", () => {
  const out = scopeCssToProject(".btn{color:red}", "proj_a");
  assert.equal(out, '[data-sdex-src="proj_a"] .btn{color:red}');
});

t("a selector list is scoped selector by selector", () => {
  const out = scopeCssToProject(".a, .b:hover{color:red}", "proj_a");
  assert.equal(out, '[data-sdex-src="proj_a"] .a,[data-sdex-src="proj_a"] .b:hover{color:red}');
});

t("the page root and body become the section, not the site it landed in", () => {
  const out = scopeCssToProject(":root{--ink:#111}\nbody{margin:0}\nhtml body p{color:#333}", "proj_a");
  assert.ok(out.includes('[data-sdex-src="proj_a"]{--ink:#111}'), out);
  assert.ok(out.includes('[data-sdex-src="proj_a"]{margin:0}'), out);
  assert.ok(out.includes('[data-sdex-src="proj_a"] p{color:#333}'), out);
  assert.ok(!/(^|[^-\w])body\s*\{/.test(out), "no bare body rule survives");
});

t("a rule inside a media query is scoped too, and the query is kept", () => {
  const out = scopeCssToProject("@media (min-width: 800px){.grid{display:flex}}", "proj_a");
  assert.equal(out, '@media (min-width: 800px){[data-sdex-src="proj_a"] .grid{display:flex}}');
});

t("keyframes and font faces are left whole: there is no selector to scope", () => {
  const out = scopeCssToProject("@keyframes spin{to{transform:rotate(360deg)}}", "proj_a");
  assert.equal(out, "@keyframes spin{to{transform:rotate(360deg)}}");
  const face = '@font-face{font-family:X;src:url("/x.woff2")}';
  assert.equal(scopeCssToProject(face, "proj_a"), face);
});

t("a statement such as @import is kept as it was", () => {
  const out = scopeCssToProject('@import url("/a.css");\n.a{color:red}', "proj_a");
  assert.ok(out.startsWith('@import url("/a.css");'), out);
  assert.ok(out.includes('[data-sdex-src="proj_a"] .a{color:red}'), out);
});

t("a brace inside a string does not end the block early", () => {
  const out = scopeCssToProject('.a::after{content:"}"}', "proj_a");
  assert.equal(out, '[data-sdex-src="proj_a"] .a::after{content:"}"}');
});

t("left and right become logical properties", () => {
  const out = toLogicalCssProperties(".a{margin-left:8px;padding-right:4px;text-align:left;float:right}");
  assert.ok(out.includes("margin-inline-start:8px"));
  assert.ok(out.includes("padding-inline-end:4px"));
  assert.ok(out.includes("text-align: start"));
  assert.ok(out.includes("float: inline-end"));
  assert.ok(!out.includes("margin-left"));
});

t("the full pipeline layers, scopes and converts in one pass", () => {
  const out = isolateImportedStylesheet(".card{padding-left:12px}\n.hero .card{color:#fff}", "proj_b");
  assert.ok(out.startsWith("@layer sdex-src-proj_b {"), out);
  assert.ok(out.includes('[data-sdex-src="proj_b"] .card{padding-inline-start:12px}'), out);
  assert.ok(out.includes('[data-sdex-src="proj_b"] .hero .card{color:#fff}'), out);
  assert.equal(isolateImportedStylesheet("   ", "proj_b"), "", "nothing to isolate, nothing written");
});

t("two projects on one canvas get one sheet each, not one per section", () => {
  const root: ForgeNode = {
    id: "root", type: "Page", name: "Site", props: {}, style: {}, children: [
      { id: "s1", type: "Section", name: "One", props: {}, style: {}, children: [], importedFrom: { projectId: "proj_a", css: ".a{color:red}" } },
      { id: "s2", type: "Section", name: "Two", props: {}, style: {}, children: [], importedFrom: { projectId: "proj_a", css: ".a{color:red}" } },
      { id: "s3", type: "Section", name: "Three", props: {}, style: {}, children: [leaf("x")] },
      { id: "s4", type: "Section", name: "Four", props: {}, style: {}, children: [], importedFrom: { projectId: "proj_b", css: ".b{color:blue}" } },
    ],
  };
  const sheets = importedStyleSheets(root);
  assert.deepEqual(sheets.map((sheet) => sheet.projectId), ["proj_a", "proj_b"]);
  assert.ok(sheets[0]!.css.includes("@layer sdex-src-proj_a"));
  assert.ok(sheets[1]!.css.includes('[data-sdex-src="proj_b"] .b'));
});

t("a block that carries no stylesheet adds no sheet", () => {
  const root: ForgeNode = { id: "r", type: "Page", name: "P", props: {}, style: {}, children: [
    { id: "s", type: "Section", name: "S", props: {}, style: {}, children: [], importedFrom: { projectId: "proj_a" } },
  ] };
  assert.deepEqual(importedStyleSheets(root), []);
});

t("the stamp keeps a project's own sheet and drops one from a project two hops back", () => {
  const node: ForgeNode = leaf("n1");
  const fromA = stampImported(node, "proj_a", ".a{color:red}");
  assert.deepEqual(fromA.importedFrom, { projectId: "proj_a", css: ".a{color:red}" });
  const toB = stampImported(fromA, "proj_b");
  assert.deepEqual(toB.importedFrom, { projectId: "proj_b" }, "A's sheet does not follow it into B");
  const restamp = stampImported(fromA, "proj_a");
  assert.equal(restamp.importedFrom?.css, ".a{color:red}", "its own sheet stays");
});

t("a drop from another project stamps the block with where it came from", () => {
  const source: ForgeNode = { id: "hero", type: "Section", name: "Hero", props: {}, style: {}, children: [leaf("a")] };
  const prepared = prepareCrossProjectDrop({
    sourceProjectId: "proj_a",
    sourceNode: source,
    sourceCss: ".hero{padding-left:8px}",
    targetExistingIds: new Set(["t1"]),
    prevSiblingOrderKey: null,
    nextSiblingOrderKey: null,
  });
  const stamped = prepared.clonedNode as unknown as ForgeNode;
  assert.equal(stamped.importedFrom?.projectId, "proj_a");
  assert.ok(prepared.isolatedCss.startsWith("@layer sdex-src-proj_a {"));
  assert.ok(prepared.isolatedCss.includes('[data-sdex-src="proj_a"] .hero{padding-inline-start:8px}'));
});

t("sanitising keeps the origin and refuses CSS that could close the style element", () => {
  const clean = sanitizeNode({
    id: "s1", type: "Section", name: "S", props: {}, style: {}, children: [],
    importedFrom: { projectId: "proj_a", css: ".a{color:red}" },
  }) as ForgeNode;
  assert.deepEqual(clean.importedFrom, { projectId: "proj_a", css: ".a{color:red}" });

  const hostile = sanitizeNode({
    id: "s2", type: "Section", name: "S", props: {}, style: {}, children: [],
    importedFrom: { projectId: "proj_a", css: ".a{color:red}</style><script>x</script>" },
  }) as ForgeNode;
  assert.deepEqual(hostile.importedFrom, { projectId: "proj_a" }, "the CSS is dropped, the origin is kept");

  const badId = sanitizeNode({
    id: "s3", type: "Section", name: "S", props: {}, style: {}, children: [],
    importedFrom: { projectId: '"><script>', css: ".a{}" },
  }) as ForgeNode;
  assert.equal(badId.importedFrom, undefined, "an id that could not be an id is not an origin");

  const plain = sanitizeNode({ id: "s4", type: "Section", name: "S", props: {}, style: {}, children: [] }) as ForgeNode;
  assert.ok(!("importedFrom" in plain), "a block made in place gets no origin field");
});

console.log(`\n${passed} checks passed`);
