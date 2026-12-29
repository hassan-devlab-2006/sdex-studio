/**
 * A linked project's preview, in the two places it can run.
 *
 * On the machine that holds the folder, the preview runs that folder and a click edits it. In the hosted
 * app there is no shell, so there is no way to reach the folder at all - and a preview that looks
 * editable but is not reads as a broken feature. The line it shows instead has to be there before
 * anything is run, has to name the folder, and has to say why, in words a person can act on.
 */

import assert from "node:assert/strict";
import { linkedPreviewState } from "../src/lib/linked/preview";

let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed += 1;
  console.log("ok  ", name);
};

const FOLDER = "/home/person/work/shop";

t("an unlinked project says nothing about folders", () => {
  assert.deepEqual(linkedPreviewState({ folderPath: null, hasShell: true }), { mode: "export", line: null });
  assert.deepEqual(linkedPreviewState({ folderPath: undefined, hasShell: false }), { mode: "export", line: null });
});

t("a linked project with the shell edits its folder and needs no line", () => {
  assert.deepEqual(linkedPreviewState({ folderPath: FOLDER, hasShell: true }), { mode: "linked", line: null });
});

t("without the shell it says it is read-only, and names the folder", () => {
  const state = linkedPreviewState({ folderPath: FOLDER, hasShell: false });
  assert.equal(state.mode, "read-only");
  assert.ok(state.line);
  assert.match(state.line!, /shop/);
  assert.match(state.line!, /read-only/);
});

t("the line explains itself instead of just refusing", () => {
  const line = linkedPreviewState({ folderPath: FOLDER, hasShell: false }).line ?? "";
  assert.match(line, /reads and writes that folder on the computer that holds it/);
  assert.doesNotMatch(line, /error|failed|unavailable/i, "a boundary is not an error");
});

t("a windows path still names the folder, not the whole path", () => {
  const line = linkedPreviewState({ folderPath: "C:\\Users\\sam\\shop", hasShell: false }).line ?? "";
  assert.match(line, /Linked to shop\./);
});

console.log(`\n${passed} checks passed`);
