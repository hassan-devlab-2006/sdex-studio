/**
 * What the runtime extractor costs, measured rather than guessed.
 * Run with: npx tsx scripts/parts-bench.mts
 */
import { TEMPLATE_CATALOG } from "../src/lib/ast/templates/catalog";
import { buildCatalogTemplate } from "../src/lib/ast/templates/loaders";
import { countNodes } from "../src/lib/ast/ops";
import { extractFrom } from "../src/lib/ast/pieces/rules";
import type { ForgeNode } from "../src/lib/ast/types";

const time = (fn: () => void): number => {
  const started = performance.now();
  fn();
  return performance.now() - started;
};

const sizes: { id: string; name: string; nodes: number; root: ForgeNode }[] = [];
for (const meta of TEMPLATE_CATALOG) {
  const root = await buildCatalogTemplate(meta.id);
  if (root) sizes.push({ id: meta.id, name: meta.name, nodes: countNodes(root), root });
}
sizes.sort((a, b) => b.nodes - a.nodes);

console.log("largest templates, one extraction each:");
for (const entry of sizes.slice(0, 5)) {
  const found = extractFrom(entry.root, entry.id, entry.name, 6);
  const runs = [0, 1, 2].map(() => time(() => extractFrom(entry.root, entry.id, entry.name, 6)));
  const parts = found.reduce((n, k) => n + k.pieces.length, 0);
  console.log("  " + String(entry.nodes).padStart(5) + " nodes  " + entry.name.slice(0, 34).padEnd(34) + " " + Math.min(...runs).toFixed(1) + "-" + Math.max(...runs).toFixed(1) + " ms  -> " + parts + " parts in " + found.length + " kinds");
}

const leaf = (i: number): ForgeNode => ({
  id: "l" + i,
  type: i % 7 === 0 ? "Input" : "Text",
  name: i % 11 === 0 ? "Email address" : "Row " + i,
  props: i % 7 === 0 ? { placeholder: "you@example.com" } : { text: "Item " + i },
  style: { fontSize: "13px", color: "#111111" },
  children: [],
});

const build = (count: number): ForgeNode => {
  const root: ForgeNode = { id: "root", type: "Page", name: "Bench page", props: {}, style: {}, children: [] };
  let made = 1;
  let cursor: ForgeNode = root;
  let i = 0;
  while (made < count) {
    const group: ForgeNode = {
      id: "g" + i,
      type: i % 5 === 0 ? "Card" : "Stack",
      name: i % 5 === 0 ? "Stat card" : "Section " + i,
      props: {},
      style: { display: "flex", flexDirection: "column", gap: "8px" },
      children: [leaf(i * 10 + 1), leaf(i * 10 + 2), leaf(i * 10 + 3)],
    };
    made += 4;
    cursor.children.push(group);
    if (cursor.children.length > 40) cursor = group;
    i += 1;
  }
  return root;
};

console.log("synthetic documents:");
for (const count of [500, 1000, 2000, 5000]) {
  const doc = build(count);
  const nodes = countNodes(doc);
  const runs = [0, 1, 2].map(() => time(() => extractFrom(doc, "bench", "Bench", 6)));
  console.log("  " + String(nodes).padStart(5) + " nodes  " + Math.min(...runs).toFixed(1) + "-" + Math.max(...runs).toFixed(1) + " ms");
}

// Worst case: a dense document where most nodes match a kind, so fingerprinting runs constantly.
const dense = (count: number): ForgeNode => {
  const root: ForgeNode = { id: "root", type: "Page", name: "Dense page", props: {}, style: {}, children: [] };
  let made = 1;
  let i = 0;
  while (made < count) {
    const card: ForgeNode = { id: "c" + i, type: "Card", name: "Stat card", props: {}, style: { padding: "12px" }, children: [] };
    card.children.push({ id: "t" + i, type: "Text", name: "Label", props: { text: "Revenue " + i }, style: {}, children: [] });
    card.children.push({ id: "u" + i, type: "Text", name: "Value", props: { text: "$" + i }, style: {}, children: [] });
    root.children.push(card);
    made += 3;
    i += 1;
  }
  return root;
};
console.log("dense documents (most nodes match a kind):");
for (const count of [1000, 2000, 4000]) {
  const doc = dense(count);
  const nodes = countNodes(doc);
  const runs = [0, 1, 2].map(() => time(() => extractFrom(doc, "dense", "Dense", 6)));
  console.log("  " + String(nodes).padStart(5) + " nodes  " + Math.min(...runs).toFixed(1) + "-" + Math.max(...runs).toFixed(1) + " ms");
}
