import assert from "node:assert/strict";
import { buildCatalogTemplate } from "../src/lib/ast/templates/loaders";
import type { ForgeProject } from "../src/lib/ast/types";
import { getExportFiles } from "../src/lib/codegen/export-cache";
import { projectRouteFiles } from "../src/lib/codegen/react";
import { syncCodeEditsToCanvasByFile } from "../src/lib/codegen/code-to-canvas";

const ast = await buildCatalogTemplate("brand_stripe");
assert.ok(ast);
const project: ForgeProject = { id: "stripe-comments-regression", name: "Stripe", ast };
const filePath = "app/page.tsx";
const source = getExportFiles(project).find((file) => file.path === filePath)!.content;
const title = "Financial infrastructure to grow your revenue";
const editedTitle = "Financial infrastructure for modern teams";
const edited = source.replace(title, editedTitle);
assert.notEqual(edited, source, "Stripe page title should be present in generated source");
const withComment = `// User's route note: keep this file intact\n${edited}`;

const synced = syncCodeEditsToCanvasByFile(project, { [filePath]: withComment });
assert.deepEqual(synced.syncedPaths, [filePath]);
assert.deepEqual(synced.preservedPaths, [filePath]);
assert.deepEqual(synced.retainedPaths, []);
assert.equal(synced.changedNodes, 1);
assert.ok(JSON.stringify(synced.project.ast).includes(editedTitle), "visual title edit should reach Design AST");
assert.equal(withComment, `// User's route note: keep this file intact\n${edited}`, "source including comment remains byte-for-byte unchanged");

// Extra, unrepresented runtime behavior remains code-only and cannot partially sync a title.
const unsupported = withComment.replace("export default function Page()", "export default function Page() {\n  console.log('custom runtime behavior');\n  return (").replace(/\n  return \(\n\s*<main/, "\n    <main");
const rejected = syncCodeEditsToCanvasByFile(project, { [filePath]: unsupported });
assert.deepEqual(rejected.syncedPaths, []);
assert.deepEqual(rejected.preservedPaths, []);
assert.deepEqual(rejected.retainedPaths, [filePath]);
assert.strictEqual(rejected.project, project, "unrepresented code must not partially alter the Design project");
assert.ok(rejected.reasons[filePath]);

// Independent route edits remain isolated; a preserved source file remains available after switching.
const routes = projectRouteFiles(project);
const pricing = routes.find((route) => route.path === "app/pricing/page.tsx")!;
const pricingSource = getExportFiles(project).find((file) => file.path === pricing.path)!.content;
const twoFiles = syncCodeEditsToCanvasByFile(project, {
  [filePath]: withComment,
  [pricing.path]: `${pricingSource}\n// pricing note`,
});
assert.deepEqual(twoFiles.syncedPaths, [filePath]);
assert.deepEqual(twoFiles.preservedPaths, [filePath]);
assert.deepEqual(twoFiles.retainedPaths, [pricing.path]);
assert.equal(withComment.includes("User's route note"), true, "switching source files cannot discard the saved override");

console.log("PASS comments remain intact while supported Stripe visual edits sync independently");
