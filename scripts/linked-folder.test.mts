/**
 * A project bound to a real folder, proved without the UI.
 *
 * A temp folder with two components and a page: bind it, apply a design edit, and check the file on disk
 * changed while every other byte in the folder did not. Then the other direction: change a file on disk,
 * re-read, and the tree follows.
 */

import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { readLinkedFolder, writeFileAtomic, writeChangedFiles } from "../src/lib/linked/folder";

let passed = 0;
const t = async (name: string, fn: () => Promise<void>) => {
  await fn();
  passed += 1;
  console.log("ok  ", name);
};

const HERO = `export function Hero() {
  return (
    <section style={{ padding: "40px", background: "#101010" }}>
      <h1 style={{ fontSize: "32px" }}>Ship the page</h1>
      <p style={{ color: "#888" }}>A hero built in code.</p>
    </section>
  );
}
`;

const FOOTER = `export function Footer() {
  return (
    <footer style={{ padding: "20px", color: "#777" }}>
      <p>Built with care.</p>
    </footer>
  );
}
`;

const PAGE = `import { Hero } from "../components/Hero";
import { Footer } from "../components/Footer";

export default function Home() {
  return (
    <main style={{ display: "flex", flexDirection: "column" }}>
      <Hero />
      <Footer />
    </main>
  );
}
`;

async function makeFolder(): Promise<string> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "sdex-linked-"));
  await fs.mkdir(path.join(root, "components"), { recursive: true });
  await fs.mkdir(path.join(root, "app"), { recursive: true });
  await fs.writeFile(path.join(root, "components", "Hero.tsx"), HERO);
  await fs.writeFile(path.join(root, "components", "Footer.tsx"), FOOTER);
  await fs.writeFile(path.join(root, "app", "page.tsx"), PAGE);
  return root;
}

/** The text of every file in the folder, so "nothing else changed" can be checked byte for byte. */
async function snapshot(root: string): Promise<Map<string, string>> {
  const { files } = await readLinkedFolder(root);
  return new Map(files.map((file) => [file.path, file.text]));
}

await t("a design edit rewrites only the file it touched, atomically, with a backup", async () => {
  const root = await makeFolder();
  const before = await snapshot(root);
  const generated = [{ path: "components/Hero.tsx", content: HERO.replace("Ship the page", "Ship it today") }];
  const outcome = await writeChangedFiles(root, generated, before);

  assert.equal(outcome.failed.length, 0, `no write failed: ${JSON.stringify(outcome.failed)}`);
  assert.deepEqual(outcome.written, ["components/Hero.tsx"], "only the edited file was written");
  const after = await snapshot(root);
  assert.match(after.get("components/Hero.tsx") ?? "", /Ship it today/);
  assert.equal(after.get("components/Footer.tsx"), before.get("components/Footer.tsx"), "the footer is untouched");
  assert.equal(after.get("app/page.tsx"), before.get("app/page.tsx"), "the page file is untouched");

  const backup = await fs.readFile(path.join(root, "components", "Hero.tsx.bak"), "utf8");
  assert.equal(backup, before.get("components/Hero.tsx"), "the previous content is kept beside the file");
  const leftovers = (await fs.readdir(path.join(root, "components"))).filter((name) => name.endsWith(".tmp"));
  assert.deepEqual(leftovers, [], "no temporary file is left behind");
});

await t("a file changed on disk reads back changed, and the backup keeps the old text", async () => {
  const root = await makeFolder();
  const before = await snapshot(root);
  await writeFileAtomic(path.join(root, "components", "Footer.tsx"), FOOTER.replace("Built with care.", "Built by hand."));
  const after = await snapshot(root);
  assert.match(after.get("components/Footer.tsx") ?? "", /Built by hand\./);
  assert.doesNotMatch(after.get("components/Footer.tsx") ?? "", /Built with care\./);
  assert.equal(after.get("components/Hero.tsx"), before.get("components/Hero.tsx"), "the other file is untouched");
  const backup = await fs.readFile(path.join(root, "components", "Footer.tsx.bak"), "utf8");
  assert.equal(backup, before.get("components/Footer.tsx"), "an atomic write keeps what it replaced");
});

await t("a file the folder does not hold is never created by a write", async () => {
  const root = await makeFolder();
  const before = await snapshot(root);
  const outcome = await writeChangedFiles(root, [{ path: "components/New.tsx", content: "export function New() { return null; }\n" }], before);
  assert.deepEqual(outcome.written, []);
  await assert.rejects(fs.stat(path.join(root, "components", "New.tsx")));
});

await t("a failed write is reported, not thrown", async () => {
  const root = await makeFolder();
  const before = await snapshot(root);
  await fs.rm(path.join(root, "components", "Hero.tsx"));
  await fs.mkdir(path.join(root, "components", "Hero.tsx"));
  const outcome = await writeChangedFiles(root, [{ path: "components/Hero.tsx", content: "changed\n" }], before);
  assert.equal(outcome.written.length, 0);
  assert.equal(outcome.failed.length, 1, "the caller is told, so it can mark the project unsaved");
  assert.ok(outcome.failed[0]!.error.length > 0);
});

console.log(`\n${passed} checks passed`);
