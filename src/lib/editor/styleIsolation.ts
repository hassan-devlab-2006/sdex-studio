/**
 * Cross-project CSS isolation and RTL-safe logical property helpers.
 *
 * Designed for SDEX Studio's Multi-Project Remix Canvas:
 * - Wraps imported section stylesheets in W3C `@layer` cascade layers to prevent selector wars.
 * - Converts common physical directional rules into CSS Logical Properties for native Arabic/RTL.
 * - Exposes a ready `content-visibility: auto` preset to keep off-screen sections cheap to render.
 */

const PHYSICAL_TO_LOGICAL: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bmargin-left\s*:/gi, "margin-inline-start:"],
  [/\bmargin-right\s*:/gi, "margin-inline-end:"],
  [/\bpadding-left\s*:/gi, "padding-inline-start:"],
  [/\bpadding-right\s*:/gi, "padding-inline-end:"],
  [/\bborder-left\s*:/gi, "border-inline-start:"],
  [/\bborder-right\s*:/gi, "border-inline-end:"],
  [/\bborder-left-width\s*:/gi, "border-inline-start-width:"],
  [/\bborder-right-width\s*:/gi, "border-inline-end-width:"],
  [/\bborder-left-color\s*:/gi, "border-inline-start-color:"],
  [/\bborder-right-color\s*:/gi, "border-inline-end-color:"],
  [/\btext-align\s*:\s*left\b/gi, "text-align: start"],
  [/\btext-align\s*:\s*right\b/gi, "text-align: end"],
  [/\bfloat\s*:\s*left\b/gi, "float: inline-start"],
  [/\bfloat\s*:\s*right\b/gi, "float: inline-end"],
];

/**
 * Sanitizes a layer identifier into a valid CSS `@layer` name.
 */
export function sanitizeLayerName(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned.length > 0 ? cleaned : "sdex-imported";
}

/**
 * Wraps raw CSS declarations/rules inside a dedicated `@layer` block so styles
 * pulled from another real website never override the host editor or target project.
 */
export function wrapInCascadeLayer(css: string, layerName = "sdex-imported"): string {
  const safeLayer = sanitizeLayerName(layerName);
  const trimmed = css.trim();
  if (!trimmed) return "";
  return `@layer ${safeLayer} {\n${trimmed}\n}\n`;
}

/**
 * Converts common physical left/right CSS declarations into W3C Logical Properties
 * so remixed sections adapt automatically between LTR and RTL (Arabic) layouts.
 */
export function toLogicalCssProperties(css: string): string {
  let result = css;
  for (const [pattern, replacement] of PHYSICAL_TO_LOGICAL) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

/**
 * Full safe-import pipeline: converts directional rules to logical properties
 * and wraps the stylesheet inside a project-scoped `@layer`.
 */
export function isolateImportedStylesheet(
  rawCss: string,
  sourceProjectId: string,
): string {
  const logical = toLogicalCssProperties(rawCss);
  return wrapInCascadeLayer(logical, `sdex-src-${sourceProjectId}`);
}

/**
 * Reusable inline style preset for off-screen canvas sections so Chromium skips
 * unnecessary layout/paint work until the user scrolls near them.
 */
export const SECTION_PERF_STYLE = {
  contentVisibility: "auto",
  containIntrinsicSize: "auto 480px",
} as const;
