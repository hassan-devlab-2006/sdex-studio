/**
 * The folder changing underneath the app, and the two places a write must refuse to go.
 *
 * A linked folder belongs to the person and to their editor. A change from outside is normal and the
 * canvas follows it - except while a write of ours is in flight, where following it would drop the
 * change on its way to disk. And a write must never leave the linked folder: not through `..`, and not
 * through a symlink, which points at a file this project does not own.
 */

import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { decideFolderChange, pathInsideRoot } from "../src/lib/linked/watch";
import { writeFileAtomic } from "../src/lib/linked/folder";

let passed = 0;
const t = async (name: string, fn: () => Promise<void> | void) => {
  await fn();
  passed += 1;
  console.log("ok  ", name);
};

const ROOT = "/home/person/shop";

await t("a change to the linked folder is re-read", () => {
  assert.deepEqual(decideFolderChange({ root: ROOT, boundRoot: ROOT, writing: false, fromApp: false }), { action: "reload" });
});

await t("a change to another folder is not this project's business", () => {
  const decision = decideFolderChange({ root: "/home/person/other", boundRoot: ROOT, writing: false, fromApp: false });
  assert.equal(decision.action, "ignore");
});

await t("an unlinked project ignores every change", () => {
  assert.equal(decideFolderChange({ root: ROOT, boundRoot: null, writing: false, fromApp: false }).action, "ignore");
});

await t("a change that lands mid-write is held, and says both versions are kept", () => {
  const decision = decideFolderChange({ root: ROOT, boundRoot: ROOT, writing: true, fromApp: false });
  assert.equal(decision.action, "hold");
  if (decision.action !== "hold") return;
  assert.match(decision.message, /Nothing was overwritten/);
  assert.match(decision.message, /\.bak/);
});

await t("a change the app made itself does not reload the canvas", () => {
  assert.equal(decideFolderChange({ root: ROOT, boundRoot: ROOT, writing: false, fromApp: true }).action, "ignore");
});

await t("a relative path stays inside the folder it belongs to", () => {
  assert.equal(pathInsideRoot(ROOT, "app/page.tsx"), "/home/person/shop/app/page.tsx");
  assert.equal(pathInsideRoot(ROOT, "./app//page.tsx"), "/home/person/shop/app/page.tsx");
  assert.equal(pathInsideRoot("C:\\shop\\", "app\\page.tsx"), "C:/shop/app/page.tsx");
});

await t("a path that climbs out of the folder is refused", () => {
  assert.equal(pathInsideRoot(ROOT, "../secrets.txt"), null);
  assert.equal(pathInsideRoot(ROOT, "app/../../etc/passwd"), null);
  assert.equal(pathInsideRoot(ROOT, "/etc/passwd"), null);
  assert.equal(pathInsideRoot(ROOT, ""), null);
});

await t("a symlink is refused instead of written through", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "sdex-symlink-"));
  const outside = path.join(root, "outside.txt");
  await fs.writeFile(outside, "not the project's file");
  const link = path.join(root, "linked.txt");
  await fs.symlink(outside, link);
  await assert.rejects(() => writeFileAtomic(link, "overwritten"), /symlink/);
  assert.equal(await fs.readFile(outside, "utf8"), "not the project's file", "the file outside the folder is untouched");
  await fs.rm(root, { recursive: true, force: true });
});

await t("a normal write still works, and keeps the previous version beside it", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "sdex-write-"));
  const target = path.join(root, "page.tsx");
  await fs.writeFile(target, "before");
  await writeFileAtomic(target, "after");
  assert.equal(await fs.readFile(target, "utf8"), "after");
  assert.equal(await fs.readFile(`${target}.bak`, "utf8"), "before");
  const leftovers = (await fs.readdir(root)).filter((name) => name.endsWith(".tmp"));
  assert.deepEqual(leftovers, [], "no temporary file is left behind");
  await fs.rm(root, { recursive: true, force: true });
});

console.log(`\n${passed} checks passed`);
