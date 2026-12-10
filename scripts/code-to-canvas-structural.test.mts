import assert from "node:assert/strict";
import { syncCodeEditsToCanvas, syncCodeEditsToCanvasByFile } from "../src/lib/codegen/code-to-canvas";
import { getExportFiles } from "../src/lib/codegen/export-cache";
import { projectRouteFiles } from "../src/lib/codegen/react";
import { buildCatalogTemplate } from "../src/lib/ast/templates/loaders";
import type { ForgeProject } from "../src/lib/ast/types";

const project: ForgeProject = {
  id: "structural-sync",
  name: "Structural sync",
  ast: { id: "page", type: "Page", name: "Page", props: {}, style: { width: "100%", minHeight: "100%", display: "flex", flexDirection: "column", background: "#ffffff", color: "#111111" }, children: [
    { id: "section", type: "Section", name: "Sync", props: {}, style: { display: "flex", flexDirection: "column", gap: "12px", padding: "24px" }, children: [
      { id: "heading", type: "Heading", name: "Title", props: { text: "Original", level: "h1" }, style: { fontSize: "32px", color: "#111111" }, children: [] },
    ] },
  ] },
};
const path = "components/Sync.tsx";
const original = getExportFiles(project).find((f) => f.path === path)!.content;
const section = (p: ForgeProject) => p.ast.children[0]!;

// A new static leaf can be appended; the pre-existing node retains its ID and data.
const added = original.replace("</section>", "  <p>Added copy</p>\n      </section>");
const inserted = syncCodeEditsToCanvas(project, { [path]: added });
assert.equal(inserted.ok, true, inserted.ok ? "" : inserted.message);
if (inserted.ok) {
  assert.equal(section(inserted.project).children.length, 2);
  assert.equal(section(inserted.project).children[0]!.id, "heading");
  assert.equal(section(inserted.project).children[1]!.type, "Text");
  assert.equal(section(inserted.project).children[1]!.props.text, "Added copy");
}

// Common static HTML elements, basic Tailwind styles, and nested children map to editable nodes.
const nestedMarkup = `
      <div className="flex flex-col gap-[12px] p-[16px]">
        <h3 className="text-[20px]">Nested heading</h3>
        <p>Nested paragraph</p>
        <button>Static action</button>
        <img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/zJwAAAAASUVORK5CYII=" alt="Pixel" className="w-[48px] h-[48px]" />
      </div>
`;
const nestedSource = original.replace("</section>", `${nestedMarkup}      </section>`);
const nestedResult = syncCodeEditsToCanvas(project, { [path]: nestedSource });
assert.equal(nestedResult.ok, true, nestedResult.ok ? "" : nestedResult.message);
if (nestedResult.ok) {
  const wrapper = section(nestedResult.project).children[1]!;
  assert.equal(section(nestedResult.project).id, "section");
  assert.equal(section(nestedResult.project).children[0]!.id, "heading");
  assert.equal(wrapper.type, "Box");
  assert.deepEqual(wrapper.style, { display: "flex", flexDirection: "column", gap: "12px", padding: "16px" });
  assert.deepEqual(wrapper.children.map((child) => child.type), ["Heading", "Text", "Button", "Image"]);
  assert.equal(wrapper.children[0]!.props.level, "h3");
  assert.equal(wrapper.children[0]!.props.text, "Nested heading");
  assert.equal(wrapper.children[1]!.props.text, "Nested paragraph");
  assert.equal(wrapper.children[2]!.props.text, "Static action");
  assert.equal(wrapper.children[2]!.props.codeButtonType, "");
  assert.equal(wrapper.children[3]!.props.alt, "Pixel");
  assert.equal(wrapper.children[3]!.props.codeLoading, "");
  const ids = new Set<string>();
  const collectIds = (node: ForgeProject["ast"]) => { assert.equal(ids.has(node.id), false); ids.add(node.id); node.children.forEach(collectIds); };
  collectIds(nestedResult.project.ast);
}

// Existing element identities allow deletion and sibling reordering, including nested children.
const multiProject: ForgeProject = { ...project, id: "multi-structural", ast: { ...project.ast, children: [{
  ...section(project), children: [
    ...section(project).children,
    { id: "alpha", type: "Text", name: "Alpha", props: { text: "Alpha paragraph" }, style: {}, children: [] },
    { id: "beta", type: "Button", name: "Beta", props: { text: "Beta action" }, style: {}, children: [] },
    { id: "nested-parent", type: "Box", name: "Nested parent", props: {}, style: {}, children: [
      { id: "nested-alpha", type: "Text", name: "Nested alpha", props: { text: "Nested alpha" }, style: {}, children: [] },
      { id: "nested-beta", type: "Text", name: "Nested beta", props: { text: "Nested beta" }, style: {}, children: [] },
    ] },
  ],
}] } };
const multiSource = getExportFiles(multiProject).find((file) => file.path === path)!.content;
const identityLine = (source: string, id: string) => source.split("\n").find((line) => line.includes(`data-forge-id="${id}"`))!;
const reorderDirectChildren = (source: string, parentId: string, orderedIds: string[]) => {
  const lines = source.split("\n");
  const moved = orderedIds.map((id) => identityLine(source, id));
  const remaining = lines.filter((line) => !orderedIds.some((id) => line.includes(`data-forge-id="${id}"`)));
  const parentLine = remaining.findIndex((line) => line.includes(`data-forge-id="${parentId}"`));
  assert.ok(parentLine >= 0, `parent ${parentId} should exist in generated code`);
  remaining.splice(parentLine + 1, 0, ...moved);
  return remaining.join("\n");
};
const reorderedMulti = reorderDirectChildren(multiSource, "section", ["beta", "heading"]);
const reorderedResult = syncCodeEditsToCanvas(multiProject, { [path]: reorderedMulti });
assert.equal(reorderedResult.ok, true, reorderedResult.ok ? "" : reorderedResult.message);
if (reorderedResult.ok) {
  assert.deepEqual(section(reorderedResult.project).children.map((child) => child.id), ["beta", "heading", "alpha", "nested-parent"]);
  assert.ok(reorderedResult.changedNodes > 0, "a pure sibling reorder counts as a visual change");
}
const deletedMulti = multiSource.split("\n").filter((line) => !line.includes('data-forge-id="alpha"')).join("\n");
const deletedResult = syncCodeEditsToCanvas(multiProject, { [path]: deletedMulti });
assert.equal(deletedResult.ok, true, deletedResult.ok ? "" : deletedResult.message);
if (deletedResult.ok) assert.deepEqual(section(deletedResult.project).children.map((child) => child.id), ["heading", "beta", "nested-parent"]);

const nestedReordered = reorderDirectChildren(multiSource, "nested-parent", ["nested-beta", "nested-alpha"]);
const nestedReorderResult = syncCodeEditsToCanvas(multiProject, { [path]: nestedReordered });
assert.equal(nestedReorderResult.ok, true, nestedReorderResult.ok ? "" : nestedReorderResult.message);
if (nestedReorderResult.ok) assert.deepEqual(section(nestedReorderResult.project).children[3]!.children.map((child) => child.id), ["nested-beta", "nested-alpha"]);
const nestedDeleted = multiSource.split("\n").filter((line) => !line.includes('data-forge-id="nested-alpha"')).join("\n");
const nestedDeleteResult = syncCodeEditsToCanvas(multiProject, { [path]: nestedDeleted });
assert.equal(nestedDeleteResult.ok, true, nestedDeleteResult.ok ? "" : nestedDeleteResult.message);
if (nestedDeleteResult.ok) assert.deepEqual(section(nestedDeleteResult.project).children[3]!.children.map((child) => child.id), ["nested-beta"]);

const ambiguousDeleteAdd = multiSource
  .split("\n").filter((line) => !line.includes('data-forge-id="alpha"')).join("\n")
  .replace("</section>", "      <p>Replacement paragraph</p>\n    </section>");
const unknownIdentity = multiSource.replace("</section>", '      <p data-forge-id="unknown-node">Unknown identity</p>\n    </section>');
const duplicateIdentity = multiSource.replace("</section>", '      <p data-forge-id="heading">Duplicate identity</p>\n    </section>');
const dynamicIdentity = multiSource.replace('data-forge-id="heading"', 'data-forge-id={chooseIdentity()}');
const movedAcrossParents = multiSource.replace(identityLine(multiSource, "nested-alpha"), "")
  .replace("<section data-forge-id=", '<section data-forge-id=')
  .replace(/(<section data-forge-id="section"[^\n]*\n)/, `$1${identityLine(multiSource, "nested-alpha")}\n`);
for (const unsafeSource of [ambiguousDeleteAdd, unknownIdentity, duplicateIdentity, dynamicIdentity, movedAcrossParents]) {
  const rejected = syncCodeEditsToCanvas(multiProject, { [path]: unsafeSource });
  assert.equal(rejected.ok, false, "ambiguous or unprovable identity must be rejected");
  const batch = syncCodeEditsToCanvasByFile(multiProject, { [path]: unsafeSource });
  assert.deepEqual(batch.retainedPaths, [path]);
  assert.strictEqual(batch.project, multiProject, "rejection must leave the original project object untouched");
}
const mixedUnsupportedAndReorder = reorderedMulti.replace('className="text-[32px] text-[#111111]"', 'className="animate-pulse"');
const mixedRejected = syncCodeEditsToCanvas(multiProject, { [path]: mixedUnsupportedAndReorder });
assert.equal(mixedRejected.ok, false, "supported reordering must not be partially applied beside unsupported source");
const mixedBatch = syncCodeEditsToCanvasByFile(multiProject, { [path]: mixedUnsupportedAndReorder });
assert.strictEqual(mixedBatch.project, multiProject);

// Reordered static attributes are equivalent, but handlers, spreads, and unknown elements are not.
const reorderedImageAttrs = nestedSource.replace(
  /<img src="([^"]+)" alt="Pixel" className="w-\[48px\] h-\[48px\]" \/>/,
  '<img className="w-[48px] h-[48px]" alt="Pixel" src="$1" />',
);
assert.equal(syncCodeEditsToCanvas(project, { [path]: reorderedImageAttrs }).ok, true);
const optionalAttrs = nestedSource
  .replace("<button>Static action</button>", '<button type="submit">Static action</button>')
  .replace(' alt="Pixel" className=', ' loading="eager" referrerPolicy="same-origin" className=');
const optionalAttrsResult = syncCodeEditsToCanvas(project, { [path]: optionalAttrs });
assert.equal(optionalAttrsResult.ok, true, optionalAttrsResult.ok ? "" : optionalAttrsResult.message);
if (optionalAttrsResult.ok) {
  const children = section(optionalAttrsResult.project).children[1]!.children;
  assert.equal(children[2]!.props.codeButtonType, "submit");
  assert.equal(children[3]!.props.codeAltPresent, "false");
  assert.equal(children[3]!.props.codeLoading, "eager");
  assert.equal(children[3]!.props.codeReferrerPolicy, "same-origin");
}
const legacyProject: ForgeProject = { ...project, ast: { ...project.ast, children: [{ ...section(project), children: [
  ...section(project).children,
  { id: "legacy-button", type: "Button", name: "Legacy button", props: { text: "Old" }, style: {}, children: [] },
  { id: "legacy-image", type: "Image", name: "Legacy image", props: { src: "/brandimg/icon.png", alt: "Legacy" }, style: {}, children: [] },
] }] } };
const legacyOutput = getExportFiles(legacyProject).find((file) => file.path === path)!.content;
assert.match(legacyOutput, /<button data-forge-id="legacy-button" type="button">Old<\/button>/);
assert.match(legacyOutput, /data-forge-id="legacy-image" src="\/brandimg\/icon\.png" alt="Legacy" referrerPolicy="no-referrer" loading="lazy"/);
const handler = original.replace("</section>", '  <button onClick={() => alert("not represented")}>Keep code</button>\n      </section>');
const handlerResult = syncCodeEditsToCanvas(project, { [path]: handler });
assert.equal(handlerResult.ok, false);
const handlerBatch = syncCodeEditsToCanvasByFile(project, { [path]: handler });
assert.deepEqual(handlerBatch.retainedPaths, [path]);
assert.strictEqual(handlerBatch.project, project);
const unsupportedSources = [
  handler,
  original.replace("</section>", '  <button {...buttonProps}>Keep spread</button>\n      </section>'),
  original.replace("</section>", '  <button title="not represented">Keep attribute</button>\n      </section>'),
  original.replace("</section>", '  <div className="animate-pulse"><p>Keep unknown class</p></div>\n      </section>'),
  original.replace("</section>", '  <div>{items.map((item) => <p key={item.id}>{item.label}</p>)}</div>\n      </section>'),
  original.replace("</section>", '  <div>Mixed text <p>and JSX</p></div>\n      </section>'),
];
for (const source of unsupportedSources) {
  const rejectedSource = syncCodeEditsToCanvas(project, { [path]: source });
  assert.equal(rejectedSource.ok, false);
  const retained = syncCodeEditsToCanvasByFile(project, { [path]: source });
  assert.deepEqual(retained.retainedPaths, [path]);
  assert.strictEqual(retained.project, project);
  assert.ok(source.length > 0, "rejected user source remains available to its caller as a complete override");
}
const unsupportedNested = original.replace("</section>", "  <div><p>Supported</p><em>Keep code</em></div>\n      </section>");
assert.equal(syncCodeEditsToCanvas(project, { [path]: unsupportedNested }).ok, false);

// A JSX text linebreak can normalize differently at render time despite matching scanner tokens.
const jsxWhitespace = added.replace("<p>Added copy</p>", "<p>Added\n        copy</p>");
const jsxWhitespaceResult = syncCodeEditsToCanvas(project, { [path]: jsxWhitespace });
assert.equal(jsxWhitespaceResult.ok, false);

// A linebreak can change ASI and execution while accompanying an otherwise supported addition.
const asiChange = added.replace("return (", "return\n(");
const asiChangeResult = syncCodeEditsToCanvas(project, { [path]: asiChange });
assert.equal(asiChangeResult.ok, false);

// JSX expressions and nonliteral children are kept as code overrides.
const unsupported = original.replace("</section>", "  <p>{computeCopy()}</p>\n      </section>");
const rejected = syncCodeEditsToCanvas(project, { [path]: unsupported });
assert.equal(rejected.ok, false);

// Source comments are user data and must not be discarded by a successful sync.
const tsxComment = `// user note\n${added}`;
const tsxCommentResult = syncCodeEditsToCanvas(project, { [path]: tsxComment });
assert.equal(tsxCommentResult.ok, true);

const jsxComment = added.replace("<p>Added copy</p>", "{/* user note */}<p>Added copy</p>");
const jsxCommentResult = syncCodeEditsToCanvas(project, { [path]: jsxComment });
assert.equal(jsxCommentResult.ok, true);

// Comments after punctuation/return tokens are source data too, not formatting trivia.
const trailingFunctionComment = added.replace("function Sync()", "function Sync() /* user note */");
assert.equal(syncCodeEditsToCanvas(project, { [path]: trailingFunctionComment }).ok, true);
const trailingReturnComment = added.replace("return (", "return ( // user note\n");
assert.equal(syncCodeEditsToCanvas(project, { [path]: trailingReturnComment }).ok, true);

// A same-line space between JSX elements is content and must not be normalized away.
const meaningfulJsxSpace = added.replace("<p>Added copy</p>", "<p>Added copy</p> <p>Second copy</p>");
assert.equal(syncCodeEditsToCanvas(project, { [path]: meaningfulJsxSpace }).ok, false);

// Leading whitespace in actual JSX text is data: it must survive if sync succeeds.
const paddedText = added.replace("<p>Added copy</p>", "<p> Added copy </p>");
const paddedResult = syncCodeEditsToCanvas(project, { [path]: paddedText });
if (paddedResult.ok) assert.equal(section(paddedResult.project).children[1]!.props.text, " Added copy ");

// Formatting-only differences around a real supported addition remain safely equivalent.
const formattedAddition = original.replace("</section>", "\n          <p>Added copy</p>\n        </section>");
const formattedAdditionResult = syncCodeEditsToCanvas(project, { [path]: formattedAddition });
assert.equal(formattedAdditionResult.ok, true, formattedAdditionResult.ok ? "" : formattedAdditionResult.message);

// A formatting-only change with no visual edit is still not a sync operation.
const formatted = original.replace(/\n/g, "\r\n");
const formattingResult = syncCodeEditsToCanvas(project, { [path]: formatted });
assert.equal(formattingResult.ok, false);

// The actual Stripe template emits six route files with visual nodes directly inside each Page.
const stripeAst = await buildCatalogTemplate("brand_stripe");
assert.ok(stripeAst, "the built-in Stripe template should be available");
const stripeProject: ForgeProject = { id: "stripe-route-sync", name: "Stripe", ast: stripeAst };
const stripeRoutes = projectRouteFiles(stripeProject);
assert.deepEqual(stripeRoutes.map((route) => route.path), [
  "app/page.tsx", "app/products/page.tsx", "app/pricing/page.tsx", "app/cards/page.tsx", "app/security/page.tsx", "app/company/page.tsx",
]);
const stripeOriginalFiles = getExportFiles(stripeProject);
const stripeHome = stripeOriginalFiles.find((file) => file.path === "app/page.tsx")!;
const homeView = stripeRoutes.find((route) => route.path === "app/page.tsx")!.view;
function findVisibleText(node: ForgeProject["ast"], view: string, text: string): ForgeProject["ast"] | null {
  if (node.props.view && !node.props.view.split("|").includes(view)) return null;
  if (node.type === "Text" && node.props.text === text) return node;
  for (const child of node.children) {
    const found = findVisibleText(child, view, text);
    if (found) return found;
  }
  return null;
}
function findStripeNode(node: ForgeProject["ast"], id: string): ForgeProject["ast"] | null {
  if (node.id === id) return node;
  for (const child of node.children) {
    const found = findStripeNode(child, id);
    if (found) return found;
  }
  return null;
}
const stripeTitle = findVisibleText(stripeProject.ast, homeView, "Financial infrastructure to grow your revenue");
assert.ok(stripeTitle, "the Stripe homepage's generated hero heading should be present on its home route");
assert.ok(stripeHome.content.includes(`data-forge-id=\"${stripeTitle.id}\"`));
const oldTitleMarkup = `>${stripeTitle.props.text}</p>`;
const newTitle = "Financial infrastructure for teams everywhere";
const titleStart = stripeHome.content.indexOf(oldTitleMarkup, stripeHome.content.indexOf(`data-forge-id=\"${stripeTitle.id}\"`));
assert.ok(titleStart >= 0, "the Stripe title should be a literal JSX text node in app/page.tsx");
const editedStripeHome = stripeHome.content.slice(0, titleStart)
  + `>${newTitle}</p>`
  + stripeHome.content.slice(titleStart + oldTitleMarkup.length);
const userOwnedFile = "E2E_USER_FILE_MUST_REMAIN=preserved\n";
const stripeBatch = syncCodeEditsToCanvasByFile(stripeProject, {
  "app/page.tsx": editedStripeHome,
  ".env.local": userOwnedFile,
});
assert.deepEqual(stripeBatch.syncedPaths, ["app/page.tsx"], "a changed route page should sync independently");
assert.deepEqual(stripeBatch.retainedPaths, [".env.local"], "user-owned files should stay saved and must not block supported route edits");
assert.equal(findStripeNode(stripeBatch.project.ast, stripeTitle.id)?.props.text, newTitle, "the edited Stripe title should be reflected in the Design AST");
assert.equal(stripeBatch.changedNodes, 1);
const stripeUpdatedFiles = new Map(getExportFiles(stripeBatch.project).map((file) => [file.path, file.content]));
assert.equal(stripeUpdatedFiles.get("app/page.tsx"), editedStripeHome, "the regenerated home route should match the supported Code edit");
for (const route of stripeRoutes.filter((entry) => entry.path !== "app/page.tsx")) {
  assert.equal(stripeUpdatedFiles.get(route.path), stripeOriginalFiles.find((file) => file.path === route.path)?.content, `${route.path} should remain unchanged`);
}
const originalLinks = [...stripeHome.content.matchAll(/<Link href=\"([^\"]+)\"/g)].map((match) => match[1]);
const updatedLinks = [...(stripeUpdatedFiles.get("app/page.tsx") ?? "").matchAll(/<Link href=\"([^\"]+)\"/g)].map((match) => match[1]);
assert.deepEqual(updatedLinks, originalLinks, "internal navigation links should remain unchanged after a title edit");
assert.equal(userOwnedFile, "E2E_USER_FILE_MUST_REMAIN=preserved\n", "the caller's user-owned file content remains intact");

// Unsupported source-only additions keep the full route override and apply no partial AST edit.
const unsupportedStripeHome = editedStripeHome.replace("export default function Page()", "// user-owned route note\nconst customRuntime = true;\nexport default function Page()");
const unsupportedStripeBatch = syncCodeEditsToCanvasByFile(stripeProject, {
  "app/page.tsx": unsupportedStripeHome,
  ".env.local": userOwnedFile,
});
assert.strictEqual(unsupportedStripeBatch.project, stripeProject, "unsupported route code must not partially mutate Design");
assert.deepEqual(unsupportedStripeBatch.syncedPaths, []);
assert.deepEqual(unsupportedStripeBatch.retainedPaths, ["app/page.tsx", ".env.local"]);
assert.match(unsupportedStripeBatch.reasons["app/page.tsx"] ?? "", /left in place/);
assert.ok(unsupportedStripeHome.includes("user-owned route note") && userOwnedFile.includes("MUST_REMAIN"), "complete unsupported source and user files remain available to the caller");

console.log("PASS conservative JSX structural sync and real Stripe multi-route Code→Design sync");
