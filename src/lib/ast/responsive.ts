import type { ForgeNode } from "./types";

/**
 * Phone reflow for composed pages. Templates are authored as desktop layouts, so on a
 * narrow frame the columns have to stack and the type has to come down; otherwise a
 * two-column section stays two columns and the copy is squeezed into a strip.
 *
 * The same hooks are used by the editor preview (container query, because the frame is
 * narrower than the window) and by the static render (media query, because there the
 * page itself is the phone).
 */

// Blocks worth stacking into. Deliberately excludes plain leaves (Box, Divider, Text, Button) so a
// row of chart bars or button chips is not turned into a column.
const CONTAINER_TYPES = new Set(["Section", "Card", "Image", "Row", "Column", "Stack", "Product", "Character", "Video"]);

/** A row worth stacking: two or more children where at least one is itself a block of content. */
export function stackHook(node: ForgeNode): Record<string, string> {
  if (node.type !== "Row" && node.type !== "Columns" && node.type !== "Stack") return {};
  if (node.children.length < 2) return {};
  const hasBlock = node.children.some((c) => c.children.length > 0 || CONTAINER_TYPES.has(c.type));
  // A row of identical leafless children is a chart or a chip strip, not a layout column pair.
  if (!hasBlock) return {};
  return hasBlock ? { "data-forge-cols": String(node.children.length) } : {};
}

/** A grid that should become one column. */
export function gridHook(node: ForgeNode): Record<string, string> {
  const cols = node.style.gridColumns;
  if (!cols) return {};
  const n = Number.parseInt(cols, 10);
  return Number.isFinite(n) && n >= 2 ? { "data-forge-grid": String(n) } : {};
}

/** A fixed-size leaf (avatar, dot, logo mark) keeps its size when the row it sits in stacks. */
export function fixedHook(node: ForgeNode): Record<string, string> {
  // A leaf, or a box that only holds a leaf: a badge, an avatar, a logo mark.
  if (node.children.some((c) => c.children.length > 0)) return {};
  return /^\d+px$/.test(String(node.style.width ?? "")) ? { "data-forge-fixed": "1" } : {};
}

export function responsiveHooks(node: ForgeNode): Record<string, string> {
  return { ...stackHook(node), ...gridHook(node), ...fixedHook(node) };
}

const RULES = `
[data-forge-cols]:not([data-forge-nav]){flex-direction:column!important;align-items:stretch!important;flex-wrap:nowrap!important}
[data-forge-cols]:not([data-forge-nav])>*:not([data-forge-fixed]){width:100%!important;max-width:100%!important;min-width:0!important}
[data-forge-fixed]{flex:none!important}
[data-forge-grid]{grid-template-columns:1fr!important}
[data-forge-grid]>*{min-width:0!important;max-width:100%!important}
[data-forge-type="Image"] img,[data-forge-type="Image"]{max-width:100%!important}
`;

/**
 * CSS for the editor preview. It is scoped to an explicit device choice, never to the
 * measured frame: opening both panels narrows the canvas, and that must not reflow the
 * page being edited. Only the mobile device button turns these rules on.
 */
export function previewResponsiveCss(): string {
  const scoped = RULES.split("\n")
    .filter((line) => line.trim().startsWith("["))
    .map((line) => `[data-forge-device="mobile"] ${line.trim()}`)
    .join("\n");
  return `${scoped}
[data-forge-device="mobile"] h1{font-size:34px!important;line-height:1.08!important;letter-spacing:-0.02em!important}
[data-forge-device="mobile"] h2{font-size:26px!important;line-height:1.14!important}
[data-forge-device="mobile"] h3{font-size:21px!important}`;
}

/** CSS for the static render: the page itself is the phone. */
export function staticResponsiveCss(max = 900): string {
  return `@media (max-width: ${max}px){${RULES}
  h1{font-size:clamp(28px,8.6vw,46px)!important;line-height:1.07!important;letter-spacing:-0.02em!important}
  h2{font-size:clamp(22px,6.4vw,34px)!important;line-height:1.13!important}
  h3{font-size:clamp(18px,5vw,25px)!important}
  }`;
}
