/**
 * The first-run demo.
 *
 * A first run has to open on two sites, because the one gesture the app teaches is dragging a section
 * out of one site into another, and a blank editor has nothing to drag. The checks here cover the two
 * things that would make that demo wrong rather than helpful: the two sites have to be two different
 * pages that share no node ids, and the seed has to happen once, never on top of somebody's work.
 */

import assert from "node:assert/strict";

// The seed reads and writes a flag in localStorage; a first run has one, so the test gives it one.
const store = new Map<string, string>();
(globalThis as unknown as { window: unknown }).window = {
  localStorage: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  },
};

const { DEMO_SITES, demoSeeded, markDemoSeeded, seedDemoProjects } = await import("../src/lib/editor/firstRun");

let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed += 1;
  console.log("ok  ", name);
};

const ids = (node: { id: string; children: { id: string; children: unknown[] }[] }): string[] => {
  const out: string[] = [];
  const walk = (n: { id: string; children: unknown[] }) => {
    out.push(n.id);
    for (const child of n.children) walk(child as { id: string; children: unknown[] });
  };
  walk(node as unknown as { id: string; children: unknown[] });
  return out;
};

t("two sites, named Site A and Site B", () => {
  const seeded = seedDemoProjects();
  assert.ok(seeded, "the demo builds");
  assert.deepEqual(seeded.map((project) => project.name), ["Site A", "Site B"]);
  assert.equal(seeded.length, DEMO_SITES.length);
});

t("the two sites are two different pages, and share no node id", () => {
  const seeded = seedDemoProjects()!;
  const [a, b] = seeded;
  assert.notEqual(a!.ast.name + JSON.stringify(a!.ast.props), b!.ast.name + JSON.stringify(b!.ast.props), "two different templates");
  const shared = ids(a!.ast as never).filter((id) => ids(b!.ast as never).includes(id));
  assert.deepEqual(shared, [], "no block id appears in both sites, or a drag would edit the wrong page");
});

t("each site has its own project id, and none collides with work already there", () => {
  const seeded = seedDemoProjects(["proj_existing"])!;
  const all = ["proj_existing", ...seeded.map((project) => project.id)];
  assert.equal(new Set(all).size, all.length);
});

t("the demo is laid down once", () => {
  store.clear();
  assert.equal(demoSeeded(), false, "a fresh browser has not seen it");
  markDemoSeeded();
  assert.equal(demoSeeded(), true, "and does not see it again");
});

console.log(`\n${passed} checks passed`);
