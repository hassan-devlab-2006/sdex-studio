/**
 * A click in the running preview, resolved to a node - and refused when it cannot be.
 *
 * The id that arrives is the only thing that crosses from the page, so it is treated as untrusted: a
 * page under construction can post anything to the window that embeds it. These checks pin the three
 * refusals apart from each other, because each has a different fix for the person reading it, and a
 * wrong one would send them looking in the wrong place.
 */

import assert from "node:assert/strict";
import { isSdexClick, resolveClick, SDEX_CLICK_TYPE } from "../src/lib/linked/click";
import { sdexIdFor, type IdMap } from "../src/lib/linked/ids";

let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed += 1;
  console.log("ok  ", name);
};

const ids: IdMap = new Map([
  [sdexIdFor("components/Hero.tsx", "element:0"), { file: "components/Hero.tsx", nodePath: "element:0" }],
  [sdexIdFor("app/page.tsx", "element:0/0"), { file: "app/page.tsx", nodePath: "element:0/0" }],
]);

t("a click on a known element names its file and node", () => {
  const id = sdexIdFor("components/Hero.tsx", "element:0");
  const result = resolveClick(ids, id);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.ref.file, "components/Hero.tsx");
  assert.equal(result.ref.nodePath, "element:0");
});

t("a click on something with no id is refused, and says why", () => {
  const result = resolveClick(ids, null);
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.match(result.message, /carries no source id/);
});

t("an id that is not in the folder is refused rather than matched to something nearby", () => {
  const result = resolveClick(ids, sdexIdFor("components/Hero.tsx", "element:99"));
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.match(result.message, /not in the linked folder any more/);
});

t("a project that is not linked is refused before anything else", () => {
  const result = resolveClick(undefined, "sd_anything");
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.match(result.message, /not linked to a folder/);
});

t("only a click message of the right shape gets through", () => {
  assert.equal(isSdexClick({ type: SDEX_CLICK_TYPE, id: "sd_abc" }), true);
  assert.equal(isSdexClick({ type: SDEX_CLICK_TYPE, id: null }), true);
  // Anything else a page might post is not a click.
  assert.equal(isSdexClick(null), false);
  assert.equal(isSdexClick("sdex-node-click"), false);
  assert.equal(isSdexClick({ type: "some-other-app", id: "sd_abc" }), false);
  assert.equal(isSdexClick({ type: SDEX_CLICK_TYPE, id: 42 }), false);
  assert.equal(isSdexClick({ type: SDEX_CLICK_TYPE, id: { file: "x" } }), false);
  assert.equal(isSdexClick({ type: SDEX_CLICK_TYPE, id: "x".repeat(200) }), false);
});

t("a page cannot smuggle a path or coordinates through the message", () => {
  // Only an id is read; extra fields are ignored, so a page cannot choose the file to write.
  const message = { type: SDEX_CLICK_TYPE, id: sdexIdFor("app/page.tsx", "element:0/0"), file: "../../etc/passwd", nodePath: "element:0" };
  assert.equal(isSdexClick(message), true);
  const result = resolveClick(ids, message.id);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.ref.file, "app/page.tsx", "the file comes from the id map, never from the message");
});

console.log(`\n${passed} checks passed`);
