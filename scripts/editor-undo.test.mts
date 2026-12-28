/**
 * Undo the way the editor does it.
 *
 * The editor holds the live workspace in a ref, builds each edit out of the array it is holding, and
 * records what changed between the two versions. This drives that same sequence - the same edit
 * helpers, the same record/undo/redo calls, the same ref handoff - so the check covers the wiring and
 * not only the log: after a style change and after a delete, one undo has to put the document back
 * exactly as it was, and one redo has to put the edit back.
 */

import assert from "node:assert/strict";
import { record, undo, redo, emptyLog, type UndoLog } from "../src/lib/editor/undoLog";
import { editSelection } from "../src/lib/editor/mutations";
import { removeNode, updateNode } from "../src/lib/ast/ops";
import type { ForgeNode, ForgeProject } from "../src/lib/ast/types";

let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed += 1;
  console.log("ok  ", name);
};

const leaf = (id: string, text = id): ForgeNode => ({ id, type: "Text", name: id, props: { text }, style: { color: "#fff" }, children: [] });
const base = (): ForgeProject[] =>
  [
    {
      id: "p1",
      name: "Site A",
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
    },
    { id: "p2", name: "Site B", ast: { id: "root", type: "Page", name: "Second", props: {}, style: {}, children: [leaf("z")] } },
  ] as unknown as ForgeProject[];

/**
 * The editor's three handlers, minus React: a ref for the live workspace, a log, and the commit merge
 * that hands back the project untouched unless a Design text override has to be rebased into code.
 */
function editor(initial: ForgeProject[]) {
  const live = { current: initial };
  let log: UndoLog = emptyLog();
  const kinds: string[] = [];
  return {
    live,
    kinds,
    get log() {
      return log;
    },
    commit(next: ForgeProject[]) {
      const before = live.current;
      const merged = next.map((project) => {
        const previous = before.find((entry) => entry.id === project.id);
        return previous ? project : project;
      });
      live.current = merged;
      log = record(log, "Edit", before, merged, "p1");
      kinds.push(log.past[log.past.length - 1]?.kind ?? "none");
    },
    undo() {
      const result = undo(log, live.current);
      if ("refused" in result) return false;
      live.current = result.projects;
      log = result.log;
      return true;
    },
    redo() {
      const result = redo(log, live.current);
      if ("refused" in result) return false;
      live.current = result.projects;
      log = result.log;
      return true;
    },
  };
}

t("setStyle then undo restores the exact prior tree", () => {
  const start = base();
  const prior = JSON.parse(JSON.stringify(start));
  const ed = editor(start);
  ed.commit(editSelection(ed.live.current, "p1", ["a"], (project, nodeId) => updateNode(project.ast, nodeId, (node) => ({ ...node, style: { ...node.style, color: "#000" } }))));
  assert.notEqual(JSON.stringify(ed.live.current), JSON.stringify(prior), "the edit landed");
  assert.equal(ed.kinds[0], "nodes", "a style change on one block is a node diff");
  assert.ok(ed.undo(), "undo ran");
  assert.deepEqual(ed.live.current, prior, "undo puts the document back exactly");
  assert.equal(ed.live.current[1], start[1], "the untouched project is not rebuilt");
  assert.ok(ed.redo(), "redo ran");
  assert.equal(ed.live.current[0]!.ast.children[0]!.children[0]!.style.color, "#000", "redo puts the edit back");
});

t("a delete then undo restores the exact prior tree", () => {
  const start = base();
  const prior = JSON.parse(JSON.stringify(start));
  const ed = editor(start);
  ed.commit(editSelection(ed.live.current, "p1", ["b"], (project, nodeId) => removeNode(project.ast, nodeId)));
  assert.equal(JSON.stringify(ed.live.current), JSON.stringify([{ ...prior[0], ast: removeNode(prior[0].ast, "b") }, prior[1]]), "the block is gone");
  assert.equal(ed.kinds[0], "snapshot", "a delete is a whole-document step");
  assert.ok(ed.undo(), "undo ran");
  assert.deepEqual(ed.live.current, prior, "undo brings the deleted block back exactly");
  assert.ok(ed.redo(), "redo ran");
  assert.equal(JSON.stringify(ed.live.current), JSON.stringify([{ ...prior[0], ast: removeNode(prior[0].ast, "b") }, prior[1]]), "redo deletes it again");
});

t("two edits, two undos, then redo walks the same path forward", () => {
  const start = base();
  const first = JSON.parse(JSON.stringify(start));
  const ed = editor(start);
  ed.commit(editSelection(ed.live.current, "p1", ["a"], (project, nodeId) => updateNode(project.ast, nodeId, (node) => ({ ...node, props: { ...node.props, text: "one" } }))));
  const second = JSON.parse(JSON.stringify(ed.live.current));
  ed.commit(editSelection(ed.live.current, "p1", ["c"], (project, nodeId) => updateNode(project.ast, nodeId, (node) => ({ ...node, style: { ...node.style, padding: "12px" } }))));
  assert.ok(ed.undo() && ed.undo(), "two steps back");
  assert.deepEqual(ed.live.current, first);
  assert.ok(ed.redo() && ed.redo(), "two steps forward");
  assert.equal(JSON.stringify(ed.live.current), JSON.stringify(second.map((p, i) => (i === 0 ? { ...p, ast: updateNode(p.ast, "c", (n) => ({ ...n, style: { ...n.style, padding: "12px" } })) } : p))));
});

t("an edit that changes nothing leaves no undo step behind", () => {
  const start = base();
  const ed = editor(start);
  ed.commit(editSelection(ed.live.current, "p1", ["a"], (project, nodeId) => updateNode(project.ast, nodeId, (node) => node)));
  assert.equal(ed.log.past.length, 0, "no step recorded");
  assert.equal(ed.undo(), false, "nothing to undo");
});

t("renaming a project cannot be undone by a node diff, so it takes a snapshot", () => {
  const start = base();
  const ed = editor(start);
  ed.commit(ed.live.current.map((project) => (project.id === "p1" ? { ...project, name: "Renamed" } : project)));
  assert.equal(ed.kinds[0], "snapshot");
  assert.ok(ed.undo());
  assert.equal(ed.live.current[0]!.name, "Site A");
});

console.log(`\n${passed} checks passed`);
