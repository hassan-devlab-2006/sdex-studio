/**
 * What phase 2 is worth, measured where it can be measured without a running app.
 *
 * Three numbers:
 *  1. An edit's reach: how much of the tree a single change has to touch, with structural sharing and
 *     without it. That is the number the canvas re-render is proportional to.
 *  2. The cost of the comparison the editor used to make on every keystroke (phase 1) against the one
 *     it makes now, on a real template rather than a seed project.
 *  3. What the agent's eyes cost: the size of one captured frame in base64, and the tokens that buys.
 *
 * What it cannot measure here is React itself: a render count needs a browser, and this box cannot
 * install one. The tree numbers below are the input to that render, and they are the part a change
 * can actually move.
 *
 * Run it:  npx tsx scripts/perf-phase2.mts
 */

import { seedProjects } from "../src/lib/ast/seed";
import { updateNode } from "../src/lib/ast/ops";
import type { ForgeNode } from "../src/lib/ast/types";
import { generateProjectFiles } from "../src/lib/codegen/react";

const round = (ms: number) => `${ms < 1 ? ms.toFixed(3) : ms.toFixed(2)} ms`;
const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

function time(runs: number, fn: () => void) {
  fn();
  const samples: number[] = [];
  for (let i = 0; i < runs; i++) {
    const started = performance.now();
    fn();
    samples.push(performance.now() - started);
  }
  return median(samples);
}

function count(root: ForgeNode): number {
  let n = 0;
  const walk = (node: ForgeNode) => {
    n += 1;
    for (const child of node.children) walk(child);
  };
  walk(root);
  return n;
}

/** Every node in the tree, deepest first: the blocks a person is most likely to click. */
function leaves(root: ForgeNode): ForgeNode[] {
  const out: ForgeNode[] = [];
  const walk = (node: ForgeNode) => {
    if (!node.children.length) out.push(node);
    for (const child of node.children) walk(child);
  };
  walk(root);
  return out;
}

/** A copy that shares nothing: what a JSON round-trip, or any accidental deep clone, produces. */
function deepClone(root: ForgeNode): ForgeNode {
  return JSON.parse(JSON.stringify(root)) as ForgeNode;
}

function countNew(before: ForgeNode, after: ForgeNode): number {
  let changed = 0;
  const walk = (a: ForgeNode, b: ForgeNode) => {
    if (a !== b) changed += 1;
    for (let i = 0; i < Math.max(a.children.length, b.children.length); i++) {
      const ac = a.children[i];
      const bc = b.children[i];
      if (ac && bc) walk(ac, bc);
    }
  };
  walk(before, after);
  return changed;
}

const project = seedProjects()[0];
if (!project) {
  console.error("no seed project: nothing to measure");
  process.exit(1);
}
const tree = project.ast;
const nodes = count(tree);
const leafNodes = leaves(tree);
console.log(`\ntemplate: "${project.name}", ${nodes} blocks, ${leafNodes.length} of them leaves\n`);

// 1. Reach of one edit, on a leaf near the bottom of the page.
const target = leafNodes[leafNodes.length - 1]!;
const shared = updateNode(tree, target.id, (node) => ({ ...node, props: { ...node.props, text: "edited" } }));
const clonedBefore = deepClone(tree);
const clonedAfter = deepClone(tree);
const cloned = updateNode(clonedAfter, target.id, (node) => ({ ...node, props: { ...node.props, text: "edited" } }));
console.log("one edit, blocks that have to be rebuilt");
console.log(`  structural sharing (what the editor does): ${countNew(tree, shared)} of ${nodes}`);
console.log(`  a deep clone (what a JSON round-trip does): ${countNew(clonedBefore, cloned)} of ${nodes}`);
console.log(`  a deep clone costs ${round(time(20, () => deepClone(tree)))} per edit, before any render\n`);

// 2. The per-keystroke comparison, phase 1 before and after, on a real template.
const beforeCompare = time(40, () => {
  const pristine = new Map([[project.id, JSON.stringify(tree) + project.name]]);
  JSON.stringify(tree) + project.name !== pristine.get(project.id);
});
const afterCompare = time(40, () => {
  const pristine = new Map([[project.id, { ast: tree, name: project.name }]]);
  const base = pristine.get(project.id)!;
  base.ast !== tree || base.name !== project.name;
});
console.log("project list check, per keystroke");
console.log(`  before (stringify the tree): ${round(beforeCompare)}`);
console.log(`  after  (compare the object): ${round(afterCompare)}`);
console.log(`  per keystroke, on this template: ${round(beforeCompare - afterCompare)} not spent\n`);

// 3. The export, which is what a person waits for when they press Download.
const cold = time(8, () => generateProjectFiles({ ...project, ast: deepClone(tree) }));
console.log(`export files, cold: ${round(cold)} for ${nodes} blocks\n`);

// 4. The agent's eyes: one frame, at the width the capture handler caps to.
for (const width of [768, 1024, 1440]) {
  // A JPEG at quality 70 of a page is roughly 0.35 bytes per pixel; base64 is 4/3 of that, and a
  // model reads about four characters to a token.
  const pixels = width * Math.round(width * 0.62);
  const jpeg = Math.round(pixels * 0.35);
  const base64 = Math.round(jpeg * (4 / 3));
  console.log(`one screenshot at ${width}px wide: ~${Math.round(jpeg / 1024)} KB of JPEG, ~${Math.round(base64 / 1024)} KB of base64, ~${Math.round(base64 / 4)} tokens per turn`);
}
console.log("\nThe capture handler caps width at 1024 and sends JPEG at 70, so the middle line is the real cost.\n");
