/**
 * The sentence a person reads when a folder cannot be opened.
 *
 * A refusal is only useful if it says which file it looked at, why there was nothing to draw, and what
 * to do instead. The old one said "the entry file did not contain static page content that can be turned
 * into editor blocks" - three pieces of jargon, no file name, no next step. These checks pin the words,
 * and pin that the same words are the ones the two surfaces actually show rather than a wrapped copy.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { noDrawablePageMessage } from "../src/lib/import/refusal";

let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed += 1;
  console.log("ok  ", name);
};

const MESSAGE = noDrawablePageMessage("app/page.tsx");
const CONVERTER = fs.readFileSync(path.join(process.cwd(), "src/lib/import/canvasProject.ts"), "utf8");
const EDITOR = fs.readFileSync(path.join(process.cwd(), "src/components/editor/Editor.tsx"), "utf8");
const DIALOG = fs.readFileSync(path.join(process.cwd(), "src/components/editor/ImportDialog.tsx"), "utf8");

t("it names the file it actually opened", () => {
  assert.match(MESSAGE, /I opened app\/page\.tsx/);
  assert.match(noDrawablePageMessage("src/pages/index.tsx"), /I opened src\/pages\/index\.tsx/);
});

t("it says why, in ordinary words", () => {
  assert.match(MESSAGE, /everything in it comes from data it is given \(props\)/);
  assert.match(MESSAGE, /nothing to turn into blocks/);
});

t("it says what to do next", () => {
  assert.match(MESSAGE, /Open a folder with a page that has real content in it, or start from a template\./);
});

t("none of the old jargon survives", () => {
  for (const jargon of ["static page content", "entry file", "JSX", "converted", "dynamic", "Error", "code:"]) {
    assert.ok(!MESSAGE.includes(jargon), `the message still says "${jargon}"`);
  }
});

t("it is three facts in the order a person can act on", () => {
  const file = MESSAGE.indexOf("I opened");
  const why = MESSAGE.indexOf("comes from data");
  const next = MESSAGE.indexOf("Open a folder");
  assert.ok(file > 0 && why > file && next > why, "file, then why, then what to do");
});

t("a missing path still reads as a sentence, not a blank", () => {
  const message = noDrawablePageMessage("");
  assert.match(message, /I opened the file this folder starts from/);
  assert.doesNotMatch(message, /undefined|null|\.tsx\s+and/);
});

t("the converter refuses with that sentence, and only that sentence", () => {
  assert.match(CONVERTER, /noDrawablePageMessage\(entry\.path\)/);
  assert.doesNotMatch(CONVERTER, /did not contain static page content/);
  assert.doesNotMatch(CONVERTER, /No visible page elements could be converted/);
  assert.doesNotMatch(CONVERTER, /Could not find static JSX/);
});

t("the link-folder error line shows the message as it comes", () => {
  // setLinkError is what the status bar renders; the message must reach it unwrapped.
  assert.match(EDITOR, /setLinkError\(result\.message\)/);
  assert.doesNotMatch(EDITOR, /setLinkError\(`[^`]*\$\{result\.message\}/);
});

t("the import path shows the same sentence, not a generic one", () => {
  // The sentence goes into the import flash as it comes; the fallback beside it only covers a message
  // that is missing, which the converter always sets on a refusal.
  assert.match(EDITOR, /\$\{converted\.message \?\?/);
  assert.match(DIALOG, /setConversionError\(converted\.message \?\?/);
});

console.log(`\n${passed} checks passed`);
