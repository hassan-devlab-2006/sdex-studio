/**
 * What phase 1 actually bought, measured on this machine instead of argued about.
 *
 * Two of the three numbers here are pure work that used to run on the main thread while somebody was
 * typing, so they are measured directly and honestly: the same code, the same data, the two versions
 * of the loop side by side. The third is the agent's prompt, which is the price of the agent being
 * able to call a tool at all.
 *
 * Run it:  npx tsx scripts/perf-phase1.mts
 * On the branch it is compared against:  git stash && npx tsx scripts/perf-phase1.mts
 */

import { seedProjects } from "../src/lib/ast/seed";
import { generateProjectFiles } from "../src/lib/codegen/react";
import { getExportFiles } from "../src/lib/codegen/export-cache";
import { geminiTools } from "../src/lib/agent/gemini";
import { READ_TOOLS } from "../src/lib/agent/tools";
import { WRITE_TOOLS } from "../src/lib/agent/writeTools";
import { REPORT_TOOL } from "../src/lib/agent/reports";

const round = (ms: number) => `${ms < 1 ? ms.toFixed(3) : ms.toFixed(2)} ms`;
const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

function time(runs: number, fn: () => void): { median: number; total: number } {
  fn(); // warm the JIT, so the first run is not the number that gets reported
  const samples: number[] = [];
  for (let i = 0; i < runs; i++) {
    const started = performance.now();
    fn();
    samples.push(performance.now() - started);
  }
  return { median: median(samples), total: samples.reduce((a, b) => a + b, 0) };
}

const projects = seedProjects();
if (!projects.length) {
  console.error("no seed projects: nothing to measure");
  process.exit(1);
}
const blocks = (() => {
  let n = 0;
  const walk = (node: { children: unknown[] }) => {
    n += 1;
    for (const child of node.children) walk(child as { children: unknown[] });
  };
  for (const project of projects) walk(project.ast as unknown as { children: unknown[] });
  return n;
})();

console.log(`\nseed: ${projects.length} project(s), ${blocks} blocks\n`);

/**
 * The editor used to decide which projects to show by stringifying every tree on every render, and a
 * render happens on every keystroke. The replacement compares the tree object itself.
 */
const before = time(40, () => {
  const pristine = new Map(projects.map((p) => [p.id, JSON.stringify(p.ast) + p.name]));
  projects.filter((p) => !pristine.has(p.id) || pristine.get(p.id) !== JSON.stringify(p.ast) + p.name);
});
const snapshot = new Map(projects.map((p) => [p.id, { ast: p.ast, name: p.name }]));
const after = time(40, () => {
  projects.filter((p) => {
    const base = snapshot.get(p.id);
    return !base || base.ast !== p.ast || base.name !== p.name;
  });
});
console.log("project list, per keystroke");
console.log(`  before (stringify every project): ${round(before.median)}`);
console.log(`  after  (compare the tree object):  ${round(after.median)}`);

/**
 * Export files were warmed 350 ms after every edit against a cache keyed on the project object. Every
 * edit makes a new object, so the cache never held anything the next edit could use: the whole export
 * was rebuilt for a dialog that was not open.
 */
const coldProject = projects[0]!;
const cold = time(6, () => generateProjectFiles({ ...coldProject, ast: { ...coldProject.ast } }));
const warm = time(200, () => getExportFiles(coldProject));
console.log("\nexport files");
console.log(`  cold (a new project object, what every edit made): ${round(cold.median)}`);
console.log(`  warm (the cache actually hit):                     ${round(warm.median)}`);
console.log(`  wasted per edit while the export dialog was closed: ${round(cold.median)}`);

/**
 * The agent's prompt, before and after phase 1: Gemini used to be sent no declarations at all, which
 * is why it could not edit anything. This is what those declarations cost on every turn.
 */
const beforePayload = 0;
const afterPayload = JSON.stringify(geminiTools([...READ_TOOLS, ...WRITE_TOOLS, REPORT_TOOL]) ?? []).length;
console.log("\ngemini tool declarations, per turn");
console.log(`  before: ${beforePayload} characters (0 tools: the agent could not call one)`);
console.log(`  after:  ${afterPayload} characters (${READ_TOOLS.length + WRITE_TOOLS.length + 1} tools)`);

console.log("\nmedian of the samples above, this machine, this run.\n");
