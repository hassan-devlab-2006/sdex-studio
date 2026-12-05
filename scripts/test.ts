import assert from "node:assert/strict";
import { TEMPLATE_CATALOG } from "../src/lib/ast/templates/catalog";
import { buildCatalogTemplate } from "../src/lib/ast/templates/loaders";
import { sanitizeNode, validateNode, safeImageSrc } from "../src/lib/ast/validate";
import { generateProjectFiles } from "../src/lib/codegen/react";
import { countNodes, findNode } from "../src/lib/ast/ops";
import { groupNodes, ungroupNode } from "../src/lib/ast/group";
import { hashSecret, checkSecret } from "../src/lib/server/store";
import type { ForgeNode } from "../src/lib/ast/types";

let passed = 0;
const t = async (name: string, fn: () => void | Promise<void>) => { await fn(); passed++; console.log("ok  ", name); };

t("catalog templates have unique ids", () => {
  assert.ok(TEMPLATE_CATALOG.length > 200);
  assert.equal(new Set(TEMPLATE_CATALOG.map((x) => x.id)).size, TEMPLATE_CATALOG.length);
});
await t("every template validates, survives sanitising unchanged in size, and exports", async () => {
  for (const tpl of TEMPLATE_CATALOG) {
    const ast = (await buildCatalogTemplate(tpl.id))!;
    assert.deepEqual(validateNode(ast), [], tpl.name);
    const safe = sanitizeNode(ast)!;
    assert.equal(countNodes(safe), countNodes(ast), `${tpl.name} lost nodes in sanitising`);
    const files = generateProjectFiles({ id: "x", name: tpl.name, ast } as never);
    assert.ok(files.some((f) => f.path === "app/page.tsx"), tpl.name);
  }
});
await t("template node ids are unique within each template", async () => {
  for (const tpl of TEMPLATE_CATALOG) {
    const ids: string[] = [];
    (function w(n: ForgeNode) { ids.push(n.id); n.children.forEach(w); })((await buildCatalogTemplate(tpl.id))!);
    assert.equal(new Set(ids).size, ids.length, tpl.name);
  }
});
await t("every template has no inert buttons", async () => {
  for (const tpl of TEMPLATE_CATALOG) (function w(n: ForgeNode) {
    if (n.type === "Button") assert.ok(n.props.go || n.props.toggle || n.props.set || n.props.sendFeed, `${tpl.name}: ${n.props.text}`);
    n.children.forEach(w);
  })((await buildCatalogTemplate(tpl.id))!);
});
t("dangerous values are rejected or cleaned", () => {
  assert.equal(safeImageSrc("javascript:alert(1)"), "");
  const bad: ForgeNode = { id: "a", type: "Heading", name: "x", props: { level: "script onload=1", onClick: "1" }, style: { color: "javascript:x" }, children: [] };
  assert.ok(validateNode(bad).length > 0);
  const clean = sanitizeNode(bad)!;
  assert.equal(clean.style.color, "");
  assert.equal(clean.props.onClick, "1"); // allowed key but never emitted: codegen is an allowlist
  const out = generateProjectFiles({ id: "p", name: "p", ast: { id: "r", type: "Page", name: "P", props: {}, style: {}, children: [bad] } } as never);
  assert.ok(!out.map((f) => f.content).join("\n").includes("onload"));
  assert.ok(!out.map((f) => f.content).join("\n").includes("onClick"));
});
await t("multi-screen templates export one route per screen with links", async () => {
  const nobu = TEMPLATE_CATALOG.find((x) => x.name === "Nobu")!;
  const files = generateProjectFiles({ id: "n", name: "Nobu", ast: (await buildCatalogTemplate(nobu.id))! } as never);
  const pages = files.filter((f) => /^app\/(.+\/)?page\.tsx$/.test(f.path));
  assert.ok(pages.length >= 5);
  assert.ok(pages.some((f) => f.content.includes("next/link")));
});
t("grouping two blocks that are not neighbours is undone into their own slots", () => {
  const leaf = (id: string): ForgeNode => ({ id, type: "Text", name: id, props: { text: id }, style: {}, children: [] });
  const page: ForgeNode = { id: "page", type: "Page", name: "Page", props: {}, style: {}, children: ["a", "b", "c", "d", "e"].map(leaf) };

  const grouped = groupNodes(page, ["b", "d"], () => "grp_1");
  if ("error" in grouped) assert.fail(grouped.error);
  // The group takes the first slot; the blocks that sat between them keep their relative order.
  assert.deepEqual(grouped.ast.children.map((c) => c.id), ["a", "grp_1", "c", "e"]);
  assert.deepEqual(findNode(grouped.ast, "grp_1")!.children.map((c) => c.id), ["b", "d"]);

  const back = ungroupNode(grouped.ast, "grp_1");
  if ("error" in back) assert.fail(back.error);
  assert.deepEqual(back.ast.children.map((c) => c.id), ["a", "b", "c", "d", "e"]);

  // The record of those slots is part of the document, so it survives a save and a reload.
  const safe = sanitizeNode(grouped.ast)!;
  assert.deepEqual(findNode(safe, "grp_1")!.origin, { parentId: "page", order: ["a", "b", "c", "d", "e"] });
  const afterSave = ungroupNode(safe, "grp_1");
  if ("error" in afterSave) assert.fail(afterSave.error);
  assert.deepEqual(afterSave.ast.children.map((c) => c.id), ["a", "b", "c", "d", "e"]);

  // A group with no record (or one dragged somewhere else) still ungroups, in its own order.
  const orphan = { ...grouped.ast, children: grouped.ast.children.map((c) => (c.id === "grp_1" ? { ...c, origin: undefined } : c)) };
  const plain = ungroupNode(orphan, "grp_1");
  if ("error" in plain) assert.fail(plain.error);
  assert.deepEqual(plain.ast.children.map((c) => c.id), ["a", "b", "d", "c", "e"]);
});
t("API keys are hashed, verify, and reject wrong keys", () => {
  const cred = hashSecret("forge_sk_example");
  assert.ok(!JSON.stringify(cred).includes("forge_sk_example"));
  assert.ok(checkSecret("forge_sk_example", cred));
  assert.ok(!checkSecret("forge_sk_other", cred));
});
console.log(`\n${passed} test groups passed`);
