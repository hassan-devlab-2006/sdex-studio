/**
 * Undo, path by path.
 *
 * The rule the editor has to keep: whatever an edit did, undo puts the document back exactly as it
 * was - same ids, same order, same props, same styles - and redo puts it back again. Each of the seven
 * ways a person or an agent can change a page is checked here against that rule, and each check also
 * reports which mechanism the log chose: a node diff for a local edit, a snapshot for a structural one.
 */

import assert from "node:assert/strict";
import { record, undo, redo, emptyLog, nodeDiff, type UndoLog } from "../src/lib/editor/undoLog";
import { insertChild, removeNode, moveNode, updateNode } from "../src/lib/ast/ops";
import { groupNodes } from "../src/lib/ast/group";
import type { ForgeNode, ForgeProject } from "../src/lib/ast/types";

let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed += 1;
  console.log("ok  ", name);
};

const leaf = (id: string, text = id): ForgeNode => ({ id, type: "Text", name: id, props: { text }, style: { color: "#fff" }, children: [] });
const base = (): ForgeProject =>
  ({
    id: "p1",
    name: "Site",
    ast: {
      id: "root",
      type: "Page",
      name: "Home",
      props: { view0: "Home" },
      style: {},
      children: [
        { id: "s1", type: "Section", name: "Hero", props: { view: "Home" }, style: {}, children: [leaf("a"), leaf("b")] },
        { id: "s2", type: "Section", name: "Body", props: { view: "Home" }, style: {}, children: [leaf("c")] },
      ],
    },
  }) as unknown as ForgeProject;

/**
 * Record one edit, then require undo to restore the tree exactly and redo to reapply it.
 *
 * The edit is applied to the tree it started from, the way the editor applies one: `commit` builds the
 * next workspace out of the projects it is holding, so untouched blocks stay the same objects. Building
 * a second tree from scratch would mark every block changed and there would be nothing to diff.
 */
function roundTrip(name: string, mutate: (project: ForgeProject) => ForgeProject): void {
  const before = base();
  const after = mutate(before);
  const log: UndoLog = record(emptyLog(), name, [before], [after], before.id);
  const entry = log.past[0]!;
  const back = undo(log, [after]);
  assert.ok("projects" in back, `${name}: undo was refused`);
  assert.deepEqual(back.projects, [before], `${name}: undo must restore the exact prior tree`);
  const forward = redo(back.log, back.projects);
  assert.ok("projects" in forward, `${name}: redo was refused`);
  const got = JSON.stringify(forward.projects);
  const want = JSON.stringify([after]);
  if (got !== want) {
    let i = 0;
    while (i < Math.min(got.length, want.length) && got[i] === want[i]) i++;
    console.log("DIFF", name, "at", i, "\n got:", got.slice(Math.max(0, i - 120), i + 120), "\nwant:", want.slice(Math.max(0, i - 120), i + 120));
  }
  assert.equal(got, want, `${name}: redo must reapply the edit`);
  console.log(`     ${name}: recorded as ${entry.kind}`);
}

t("setStyle", () => {
  roundTrip("setStyle", (project) => ({ ...project, ast: updateNode(project.ast, "a", (node) => ({ ...node, style: { ...node.style, color: "#000" } })) }));
});

t("setProp", () => {
  roundTrip("setProp", (project) => ({ ...project, ast: updateNode(project.ast, "a", (node) => ({ ...node, props: { ...node.props, text: "changed" } })) }));
});

t("insert", () => {
  roundTrip("insert", (project) => ({ ...project, ast: insertChild(project.ast, "s1", leaf("new")) }));
});

t("delete", () => {
  roundTrip("delete", (project) => ({ ...project, ast: removeNode(project.ast, "b") }));
});

t("move", () => {
  roundTrip("move", (project) => ({ ...project, ast: moveNode(project.ast, "c", "s1") }));
});

t("group", () => {
  roundTrip("group", (project) => {
    const grouped = groupNodes(project.ast, ["a", "b"], () => "grp_1");
    return { ...project, ast: "ast" in grouped ? grouped.ast : project.ast };
  });
});

t("an agent write that touches two blocks in one step", () => {
  roundTrip("agent write", (project) => {
    const one = updateNode(project.ast, "a", (node) => ({ ...node, props: { ...node.props, text: "one" } }));
    const two = updateNode(one, "c", (node) => ({ ...node, style: { ...node.style, padding: "12px" } }));
    return { ...project, ast: two };
  });
});

t("a local edit is recorded as a node diff, not a whole document", () => {
  const before = base();
  const after = { ...before, ast: updateNode(before.ast, "a", (node) => ({ ...node, props: { ...node.props, text: "x" } })) };
  const diff = nodeDiff([before], [after]);
  assert.ok(diff, "a one-block edit is describable");
  // The top of a changed subtree is what is stored: the root here, because the root's children array
  // is a new array once anything under it changes. What matters is that it is not the whole document.
  assert.ok(Object.keys(diff.before.p1!).length < 6, "fewer subtrees than the document has nodes");
  assert.equal(diff.before.p1!.a!.props.text, "a", "the block that changed is in there, as it was");
});

t("a structural edit is recorded as a snapshot", () => {
  const before = base();
  const after = { ...before, ast: removeNode(before.ast, "b") };
  assert.equal(nodeDiff([before], [after]), null, "a delete cannot be described as a node swap");
  const log = record(emptyLog(), "delete", [before], [after], before.id);
  assert.equal(log.past[0]!.kind, "snapshot");
});

t("undo refuses rather than half-applying when a block is gone", () => {
  const before = base();
  const edited = { ...before, ast: updateNode(before.ast, "a", (node) => ({ ...node, props: { ...node.props, text: "x" } })) };
  const log = record(emptyLog(), "edit", [before], [edited], before.id);
  const gutted = [{ ...edited, ast: removeNode(edited.ast, "a") }];
  const result = undo(log, gutted);
  assert.ok("refused" in result, "the log must say it cannot undo, not corrupt the page");
});

t("the log keeps fifty steps and drops the oldest", () => {
  let log = emptyLog();
  let project = base();
  for (let i = 0; i < 60; i++) {
    const next = { ...project, ast: updateNode(project.ast, "a", (node) => ({ ...node, props: { ...node.props, text: `v${i}` } })) };
    log = record(log, `edit ${i}`, [project], [next], project.id);
    project = next;
  }
  assert.equal(log.past.length, 50);
  assert.equal(log.past[log.past.length - 1]!.label, "edit 59");
});

console.log(`\n${passed} checks passed`);
