/**
 * The ids that tie a rendered element to its source node.
 *
 * They have to be derived, not random: an untouched node must hash to the same id after a re-read, or
 * every reload would lose the canvas's selection and its undo history. And they must never leave the
 * app in exported code.
 */

import assert from "node:assert/strict";
import { idsInSource, sdexIdFor, stripSdexIds, SDEX_ID_ATTR } from "../src/lib/linked/ids";

let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed += 1;
  console.log("ok  ", name);
};

t("the same file and position always give the same id", () => {
  assert.equal(sdexIdFor("components/Hero.tsx", "element:0/0"), sdexIdFor("components/Hero.tsx", "element:0/0"));
});

t("a different file or a different position gives a different id", () => {
  const a = sdexIdFor("components/Hero.tsx", "element:0/0");
  assert.notEqual(a, sdexIdFor("components/Footer.tsx", "element:0/0"));
  assert.notEqual(a, sdexIdFor("components/Hero.tsx", "element:0/1"));
});

t("windows and posix paths are the same file", () => {
  assert.equal(sdexIdFor("components\\Hero.tsx", "element:0/0"), sdexIdFor("components/Hero.tsx", "element:0/0"));
});

t("an untouched node keeps its id across a re-read", () => {
  const first = idsInSource(`<section ${SDEX_ID_ATTR}="${sdexIdFor("app/page.tsx", "element:0")}"><h1 ${SDEX_ID_ATTR}="${sdexIdFor("app/page.tsx", "element:0/0")}" /></section>`);
  const second = idsInSource(`<section ${SDEX_ID_ATTR}="${sdexIdFor("app/page.tsx", "element:0")}"><h1 ${SDEX_ID_ATTR}="${sdexIdFor("app/page.tsx", "element:0/0")}" /></section>`);
  assert.deepEqual(first, second);
  assert.equal(first.length, 2);
});

t("stripping leaves the markup valid and nothing of the id behind", () => {
  const source = `<div ${SDEX_ID_ATTR}="sd_abc" className="x">\n  <p ${SDEX_ID_ATTR}="sd_def">hi</p>\n</div>`;
  const stripped = stripSdexIds(source);
  assert.doesNotMatch(stripped, /data-sdex-id/);
  assert.match(stripped, /<div className="x">/);
  assert.match(stripped, /<p>hi<\/p>/);
});

console.log(`\n${passed} checks passed`);
