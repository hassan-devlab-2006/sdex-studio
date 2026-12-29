/**
 * Undoing a linked edit is a write, and these are the rules that keeps it from lying.
 *
 * The step carries the whole file before and after, so undo can put the earlier bytes back rather than
 * moving the canvas and leaving the file alone - which would leave the person looking at one text and
 * their file holding another. And because the file can change outside the app between the edit and the
 * undo, the file on disk has to still be the text this step produced; if it is not, the undo is refused
 * and nothing is written.
 */

import assert from "node:assert/strict";
import { emptyLog, record, redo, undo, type LinkedWrite } from "../src/lib/editor/undoLog";
import { planLinkedUndo } from "../src/lib/linked/undo";
import type { ForgeProject } from "../src/lib/ast/types";

let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed += 1;
  console.log("ok  ", name);
};

const BEFORE = `export function Hero() {\n  return (\n    <section>\n      <h1>Ship the page</h1>\n    </section>\n  );\n}\n`;
const AFTER = BEFORE.replace("Ship the page", "Ship it today");

const LINKED: LinkedWrite = { projectId: "p1", file: "components/Hero.tsx", before: BEFORE, after: AFTER };

function project(text: string): ForgeProject {
  return {
    id: "p1",
    name: "Linked",
    ast: { id: "root", type: "page", name: "Page", props: {}, style: {}, children: [
      { id: "h1", type: "heading", name: "Heading", props: { text }, style: {}, children: [] },
    ] },
    folderPath: "/home/person/shop",
  } as unknown as ForgeProject;
}

const step = record(emptyLog(), "Edit", [project("Ship the page")], [project("Ship it today")], "p1", LINKED);

t("the step remembers the file it wrote, before and after", () => {
  const entry = step.past[step.past.length - 1];
  assert.deepEqual(entry?.linked, LINKED);
});

t("undoing it asks for the earlier bytes, compared as a whole file", () => {
  const result = undo(step, [project("Ship it today")]);
  assert.ok(!("refused" in result));
  if ("refused" in result) return;
  assert.deepEqual(result.linked, LINKED);
  const plan = planLinkedUndo(result.linked, "undo", AFTER);
  assert.equal(plan.action, "write");
  if (plan.action !== "write") return;
  assert.equal(plan.text, BEFORE, "the whole file, not a line of it");
  assert.equal(plan.file, "components/Hero.tsx");
});

t("redoing it asks for the later bytes", () => {
  const undone = undo(step, [project("Ship it today")]);
  assert.ok(!("refused" in undone));
  if ("refused" in undone) return;
  const redone = redo(undone.log, undone.projects);
  assert.ok(!("refused" in redone));
  if ("refused" in redone) return;
  const plan = planLinkedUndo(redone.linked, "redo", BEFORE);
  assert.equal(plan.action, "write");
  if (plan.action !== "write") return;
  assert.equal(plan.text, AFTER);
});

t("an undo over a file that changed on disk is refused, and writes nothing", () => {
  const plan = planLinkedUndo(LINKED, "undo", `${AFTER}\n// edited in the person's own editor\n`);
  assert.equal(plan.action, "refuse");
  if (plan.action !== "refuse") return;
  assert.match(plan.message, /changed on disk since this edit/);
  assert.match(plan.message, /Nothing was written/);
  assert.doesNotMatch(plan.message, /\.bak|stack|undefined/);
});

t("a redo is refused when the undo never reached the file", () => {
  const plan = planLinkedUndo(LINKED, "redo", AFTER);
  assert.equal(plan.action, "refuse");
});

t("a file that has gone from the folder is refused, not recreated", () => {
  const plan = planLinkedUndo(LINKED, "undo", null);
  assert.equal(plan.action, "refuse");
  if (plan.action !== "refuse") return;
  assert.match(plan.message, /not in the folder any more/);
});

t("an edit with no file behind it undoes exactly as it did before", () => {
  const plain = record(emptyLog(), "Edit", [project("Ship the page")], [project("Ship it today")], "p1");
  const result = undo(plain, [project("Ship it today")]);
  assert.ok(!("refused" in result));
  if ("refused" in result) return;
  assert.equal(result.linked, undefined);
  assert.deepEqual(planLinkedUndo(result.linked, "undo", "anything"), { action: "none" });
});

console.log(`\n${passed} checks passed`);
