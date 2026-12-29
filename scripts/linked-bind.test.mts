/**
 * Linking a folder: the project that comes back, and the folder that does not change.
 *
 * The point of a linked project is that the folder is the truth. So the two things worth proving here
 * are that binding reads a folder into a canvas whose ids point at real files, and that binding writes
 * nothing at all - a person who opens their own repository in the studio should not find it edited
 * afterwards, in their editor or in their git diff.
 */

import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { bindFromSources } from "../src/lib/linked/bind";
import { bindFolderToProject } from "../src/lib/linked/project";

let passed = 0;
const t = async (name: string, fn: () => Promise<void>) => {
  await fn();
  passed += 1;
  console.log("ok  ", name);
};

const HERO = `export function Hero() {
  return (
    <section style={{ padding: "40px" }}>
      <h1 style={{ fontSize: "32px" }}>Ship the page</h1>
    </section>
  );
}
`;

const PAGE = `import { Hero } from "../components/Hero";

export default function Home() {
  return (
    <main style={{ display: "flex", flexDirection: "column" }}>
      <Hero />
    </main>
  );
}
`;

async function makeFolder(): Promise<string> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "sdex-bind-"));
  await fs.mkdir(path.join(root, "components"), { recursive: true });
  await fs.mkdir(path.join(root, "app"), { recursive: true });
  await fs.writeFile(path.join(root, "components", "Hero.tsx"), HERO);
  await fs.writeFile(path.join(root, "app", "page.tsx"), PAGE);
  return root;
}

await t("binding reads the folder into a project that remembers where it came from", async () => {
  const root = await makeFolder();
  const result = await bindFolderToProject(root, { id: "p1", name: "Linked" });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.project.folderPath, root);
  assert.ok(result.project.ast, "the folder becomes the canvas");
  assert.ok(result.ids.size >= 4, `every element gets an id, got ${result.ids.size}`);
  for (const [id, ref] of result.ids) {
    assert.match(id, /^sd_/);
    assert.match(ref.nodePath, /^element:/);
    assert.ok(["components/Hero.tsx", "app/page.tsx"].includes(ref.file), ref.file);
  }
  await fs.rm(root, { recursive: true, force: true });
});

await t("binding writes nothing to the folder", async () => {
  const root = await makeFolder();
  const before = await fs.readFile(path.join(root, "components", "Hero.tsx"), "utf8");
  const result = await bindFolderToProject(root, { id: "p1" });
  assert.equal(result.ok, true);
  const after = await fs.readFile(path.join(root, "components", "Hero.tsx"), "utf8");
  assert.equal(after, before, "the person's file must be byte for byte what they wrote");
  assert.doesNotMatch(after, /data-sdex-id/);
  const listing = (await fs.readdir(path.join(root, "components"))).sort();
  assert.deepEqual(listing, ["Hero.tsx"], "no temporary or backup file may be left behind");
  await fs.rm(root, { recursive: true, force: true });
});

await t("the same folder read twice gives the same ids", async () => {
  const root = await makeFolder();
  const first = await bindFolderToProject(root, { id: "p1" });
  const second = await bindFolderToProject(root, { id: "p1" });
  assert.equal(first.ok && second.ok, true);
  if (!first.ok || !second.ok) return;
  assert.deepEqual([...first.ids.keys()].sort(), [...second.ids.keys()].sort());
  await fs.rm(root, { recursive: true, force: true });
});

await t("a folder with nothing to read is refused, not half-bound", async () => {
  const empty = await fs.mkdtemp(path.join(os.tmpdir(), "sdex-empty-"));
  const result = await bindFolderToProject(empty, { id: "p1" });
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.message, /no readable code/);
  await fs.rm(empty, { recursive: true, force: true });
});

await t("a name given at bind time wins over the folder's own name", async () => {
  const result = await bindFromSources("/tmp/whatever-folder", [{ path: "app/page.tsx", text: PAGE }], { id: "p1", name: "My Shop" });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.project.name, "My Shop");
  assert.equal(result.project.folderPath, "/tmp/whatever-folder");
});

console.log(`\n${passed} checks passed`);
