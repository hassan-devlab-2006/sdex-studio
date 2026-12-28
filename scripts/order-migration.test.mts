/**
 * The order key, from the outside in.
 *
 * What has to be true for this to be safe on somebody's saved project: a document with no keys gets
 * them from the order it already has, a document that has them is left alone, the order the keys
 * describe is the order the page already reads in, and nothing about the export changes.
 */

import assert from "node:assert/strict";
import { withOrderKeys, countOrderKeys } from "../src/lib/ast/order";
import { sortByOrderKey } from "../src/lib/editor/fractionalOrder";
import { generateProjectFiles } from "../src/lib/codegen/react";
import type { ForgeNode, ForgeProject } from "../src/lib/ast/types";

let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed += 1;
  console.log("ok  ", name);
};

const leaf = (id: string): ForgeNode => ({ id, type: "Text", name: id, props: { text: id }, style: {}, children: [] });
/** A project saved before the field existed: no `order` anywhere. */
const legacy: ForgeNode = {
  id: "root",
  type: "Page",
  name: "Home",
  props: { view0: "Home" },
  style: {},
  children: [
    { id: "s1", type: "Section", name: "Hero", props: { view: "Home" }, style: {}, children: [leaf("a"), leaf("b")] },
    { id: "s2", type: "Section", name: "Footer", props: { view: "Home" }, style: {}, children: [leaf("c")] },
  ],
};

t("a project saved without the field loads and gets keys", () => {
  assert.equal(countOrderKeys(legacy).without, 6, "the fixture starts with none, the root included");
  const migrated = withOrderKeys(legacy);
  const after = countOrderKeys(migrated);
  assert.equal(after.withKey, 5, "every child, at both levels");
  assert.equal(after.without, 1, "the root has no siblings, so it has no order");
});

t("the keys describe the order the page already reads in", () => {
  const migrated = withOrderKeys(legacy);
  const keys = Object.fromEntries(migrated.children.map((child) => [child.id, child.order ?? ""]));
  const sorted = sortByOrderKey(migrated.children, keys).map((child) => child.id);
  assert.deepEqual(sorted, migrated.children.map((child) => child.id), "a sort by key is a no-op on the order it came from");
  const inner = migrated.children[0]!;
  const innerKeys = Object.fromEntries(inner.children.map((child) => [child.id, child.order ?? ""]));
  assert.deepEqual(sortByOrderKey(inner.children, innerKeys).map((c) => c.id), ["a", "b"]);
});

t("a document that already has keys is not copied at all", () => {
  const migrated = withOrderKeys(legacy);
  assert.equal(withOrderKeys(migrated), migrated, "same object back, so the canvas does not redraw for a no-op");
});

t("the nodes themselves are untouched apart from the new field", () => {
  const migrated = withOrderKeys(legacy);
  assert.deepEqual(migrated.children.map((c) => c.id), ["s1", "s2"]);
  assert.deepEqual(migrated.children[0]!.children.map((c) => c.id), ["a", "b"]);
  assert.deepEqual(migrated.children[0]!.props, { view: "Home" });
  assert.equal(migrated.order, undefined, "the root has no order: it has no siblings");
});

t("the export is byte-identical with and without the field", () => {
  const project = (ast: ForgeNode): ForgeProject => ({ id: "p1", name: "Site", ast } as unknown as ForgeProject);
  const before = generateProjectFiles(project(legacy));
  const after = generateProjectFiles(project(withOrderKeys(legacy)));
  assert.equal(before.length, after.length);
  for (let i = 0; i < before.length; i++) {
    assert.equal(after[i]!.path, before[i]!.path);
    assert.equal(after[i]!.content, before[i]!.content, `${before[i]!.path} changed`);
  }
});

t("keys survive a round trip through JSON, which is how a project is saved", () => {
  const migrated = withOrderKeys(legacy);
  const reloaded = JSON.parse(JSON.stringify(migrated)) as ForgeNode;
  assert.deepEqual(countOrderKeys(reloaded), { withKey: 5, without: 1 });
  assert.equal(withOrderKeys(reloaded), reloaded, "nothing to migrate on the second load");
});

console.log(`\n${passed} checks passed`);
