/**
 * Audit the piece library: counts per kind, and every piece built, validated, sanitised and
 * re-themed. Run with: npx tsx scripts/piece-audit.mts
 */
import { PIECE_COUNT, PIECE_KIND_COUNT, configurePartsLoader, loadAllKinds } from "../src/lib/ast/pieces/index";
import { readFileSync } from "node:fs";
import { validateNode, sanitizeNode } from "../src/lib/ast/validate";
import { ELEMENTS } from "../src/lib/ast/registry";
import { ICON_MAP } from "../src/lib/ast/icons";
import { retheme, type ForgeTheme } from "../src/lib/ast/theme";
import { countNodes } from "../src/lib/ast/ops";
import type { ForgeNode } from "../src/lib/ast/types";

const STYLE_KEYS = new Set([
  "display", "flexDirection", "alignItems", "justifyContent", "flexWrap", "textAlign", "textTransform",
  "overflow", "position", "flex", "cursor", "whiteSpace", "objectFit", "objectPosition",
  "background", "color", "borderColor", "borderWidth", "borderStyle", "borderRadius",
  "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth",
  "padding", "paddingX", "paddingY", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "margin", "marginTop", "marginBottom", "marginLeft", "marginRight",
  "gap", "width", "height", "minHeight", "maxWidth", "fontFamily", "fontSize", "fontWeight",
  "lineHeight", "letterSpacing", "direction", "opacity", "top", "right", "bottom", "left",
  "boxShadow", "backdropFilter", "gridColumns",
]);

const problems: string[] = [];
configurePartsLoader(async (kindId) => JSON.parse(readFileSync(`public/parts/${kindId}.json`, "utf8")));
const PIECE_KINDS = await loadAllKinds();
const report: { kind: string; pieces: number; nodes: number; largest: string }[] = [];

const walk = (node: ForgeNode, fn: (n: ForgeNode) => void) => {
  fn(node);
  node.children.forEach((child) => walk(child, fn));
};

let total = 0;
for (const kind of PIECE_KINDS) {
  let nodes = 0;
  let largest = { name: "", count: 0 };
  const ids = new Set<string>();
  for (const variant of kind.variants) {
    total += 1;
    const built = variant.build();
    const again = variant.build();
    if (!ELEMENTS[built.type]) problems.push(`${variant.id}: root type ${built.type} is not registered`);
    // The nine original element kinds clone a fixed tree and are re-idded on insert; the new kinds mint ids per build.
    if (!variant.id.includes("_") && built.id === again.id) problems.push(`${variant.id}: build() reused an id, pieces must be fresh`);
    const carried = variant.id.includes("_");
    if (!variant.id.includes("_") && !built.children.length) problems.push(`${variant.id}: empty piece, it renders as nothing`);
    const issues = validateNode(built);
    if (issues.length) problems.push(`${variant.id}: ${issues.map((i) => `${i.path} ${i.problem}`).join("; ")}`);
    const clean = sanitizeNode(built);
    if (!clean) problems.push(`${variant.id}: sanitising dropped the whole piece`);
    else if (countNodes(clean) !== countNodes(built)) problems.push(`${variant.id}: sanitising lost ${countNodes(built) - countNodes(clean)} nodes`);
    let count = 0;
    walk(built, (node) => {
      count += 1;
      if (!ELEMENTS[node.type]) problems.push(`${variant.id}: unregistered node type ${node.type} in ${node.name}`);
      if (ids.has(node.id)) problems.push(`${variant.id}: duplicate node id ${node.id}`);
      ids.add(node.id);
      if (!variant.id.includes("_")) for (const key of Object.keys(node.style)) if (!STYLE_KEYS.has(key)) problems.push(`${variant.id}: unsupported style key ${key} on ${node.name}`);
      if (node.type === "Icon" && !ICON_MAP[node.props.name]) problems.push(`${variant.id}: unknown icon "${node.props.name}" on ${node.name}`);
      if (!variant.id.includes("_") && (node.type === "Text" || node.type === "Heading") && !String(node.props.text ?? "").trim()) problems.push(`${variant.id}: ${node.name} has no text`);
      if (!variant.id.includes("_") && node.type === "Button" && !String(node.props.text ?? "").trim()) problems.push(`${variant.id}: button with no label`);
    });
    nodes += count;
    if (count > largest.count) largest = { name: variant.name, count };
  }
  report.push({ kind: kind.name, pieces: kind.variants.length, nodes: Math.round(nodes / kind.variants.length), largest: `${largest.name} (${largest.count})` });
}

/** A light project: every token must move, and no dark default may survive. */
const LIGHT: ForgeTheme = {
  canvas: "#fffcf8", surface: "#ffffff", surfaceAlt: "#f4efe6", border: "#e6ddcf",
  text: "#1f1f1e", muted: "#6b6459", accent: "#1f1f1e", accentText: "#fffcf8",
  font: "Inter, system-ui, sans-serif", radius: "10px",
};

let leftover = 0;
for (const kind of PIECE_KINDS) {
  for (const variant of kind.variants) {
    const built = variant.build();
    const themed = retheme(built, LIGHT);
    walk(themed, (node) => {
      const colors = [node.style.background, node.style.color, node.style.borderColor].filter(Boolean) as string[];
      for (const color of colors) if (/#0a0a0d|#101014|#1b1b21|#f2f2f4|#f3f3f5|#8a8a93/i.test(color)) {
        leftover += 1;
        problems.push(`${variant.id}: ${color} survived re-theming on ${node.name}`);
      }
    });
  }
}

const pad = (value: string | number, width: number) => String(value).padEnd(width);
console.log(`${pad("kind", 24)}${pad("pieces", 8)}${pad("avg nodes", 11)}largest`);
for (const row of report) console.log(`${pad(row.kind, 24)}${pad(row.pieces, 8)}${pad(row.nodes, 11)}${row.largest}`);
console.log(`\nkinds: ${PIECE_KIND_COUNT}   pieces: ${total}   declared: ${PIECE_COUNT}   tokens left un-themed: ${leftover}`);
if (total !== PIECE_COUNT) problems.push(`count mismatch: walked ${total}, exported ${PIECE_COUNT}`);
if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const problem of problems.slice(0, 60)) console.log(`  - ${problem}`);
  process.exitCode = 1;
} else {
  console.log("\nall pieces built, validated, sanitised and re-themed");
}
