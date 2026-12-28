/**
 * Cross-project CSS isolation and RTL-safe logical property helpers.
 *
 * Designed for SDEX Studio's Multi-Project Remix Canvas:
 * - Wraps imported section stylesheets in W3C `@layer` cascade layers to prevent selector wars.
 * - Converts common physical directional rules into CSS Logical Properties for native Arabic/RTL.
 * - Exposes a ready `content-visibility: auto` preset to keep off-screen sections cheap to render.
 */

import type { ForgeNode } from "@/lib/ast/types";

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

/** The layer a project's imported rules live in: one per source project, so two cannot collide. */
export function layerNameFor(sourceProjectId: string): string {
  return sanitizeLayerName(`sdex-src-${sourceProjectId}`);
}

/** The value a section carries in `data-sdex-src`, and the name its layer and selectors are built from. */
export function sourceScopeId(sourceProjectId: string): string {
  return sanitizeLayerName(sourceProjectId);
}

/** The attribute selector a section's own rules are confined to. */
export function scopeSelectorFor(sourceProjectId: string): string {
  return `[data-sdex-src="${sourceScopeId(sourceProjectId)}"]`;
}

/**
 * Mark a block as having come from another project, with that project's stylesheet when there is one.
 * The root of the moved subtree is what carries it: the scope attribute on that one element covers
 * every block inside it, and a stamp on each child would say the same thing many times.
 */
export function stampImported<T extends { importedFrom?: ForgeNode["importedFrom"] }>(
  node: T,
  sourceProjectId: string,
  css?: string,
): T {
  // The sheet that travels with the stamp is the one the project it came from actually had: a sheet
  // from a project two hops back is not this project's stylesheet.
  const carried = node.importedFrom?.projectId === sourceScopeId(sourceProjectId) ? node.importedFrom?.css : undefined;
  const sheet = css && css.trim() ? css : carried;
  return { ...node, importedFrom: { projectId: sourceScopeId(sourceProjectId), ...(sheet ? { css: sheet } : {}) } };
}

/** Split on a separator that is not inside brackets, parens or a quoted string. */
function splitTopLevel(input: string, separator: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let start = 0;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i]!;
    if (quote) {
      if (ch === "\\") i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth--;
    else if (ch === separator && depth === 0) {
      parts.push(input.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(input.slice(start));
  return parts;
}

/**
 * One selector, confined to the imported section. `:root`, `html` and `body` become the section
 * itself, because the page's root and body are the site it landed in, not the one it came from.
 */
function scopeSelector(selector: string, scope: string): string {
  const s = selector.trim();
  if (!s) return s;
  if (s.startsWith(scope)) return s;
  if (/^(?::root|html|body|:host)$/i.test(s)) return scope;
  // "html body p" names the page the section came from, so the whole run of root names collapses
  // into the section: what is left is the part inside it.
  const rooted = /^(?::root|html|body)((?:[\s>+~]+(?::root|html|body))*)([\s>+~].*)?$/i.exec(s);
  if (rooted) {
    const rest = (rooted[2] ?? "").trim();
    return rest ? `${scope} ${rest}` : scope;
  }
  return `${scope} ${s}`;
}

/**
 * Prefix every style rule's selectors with the section's scope, recursing into conditional groups.
 * `@keyframes`, `@font-face` and `@property` cannot be scoped and are left whole: they are inside the
 * layer, so they still lose to the target site's own rules.
 */
export function scopeCssToProject(css: string, sourceProjectId: string): string {
  const scope = scopeSelectorFor(sourceProjectId);
  return scopeRules(css, scope);
}

function scopeRules(css: string, scope: string): string {
  let out = "";
  let i = 0;
  while (i < css.length) {
    // The prelude runs to the next `{` or `;`, whichever comes first outside a string.
    let j = i;
    let quote: string | null = null;
    while (j < css.length) {
      const ch = css[j]!;
      if (quote) {
        if (ch === "\\") j++;
        else if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === "{" || ch === ";") break;
      j++;
    }
    if (j >= css.length) {
      out += css.slice(i);
      break;
    }
    const prelude = css.slice(i, j);
    if (css[j] === ";") {
      // @import, @charset and friends: a statement, not a block.
      out += css.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    // Walk to the matching close brace.
    let k = j + 1;
    let level = 1;
    quote = null;
    while (k < css.length && level > 0) {
      const ch = css[k]!;
      if (quote) {
        if (ch === "\\") k++;
        else if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === "{") level++;
      else if (ch === "}") level--;
      k++;
    }
    const body = css.slice(j + 1, k - 1);
    const head = prelude.trim();
    if (/^@(media|supports|container|layer|document|scope)\b/i.test(head)) {
      out += `${prelude}{${scopeRules(body, scope)}}`;
    } else if (head.startsWith("@")) {
      out += `${prelude}{${body}}`;
    } else {
      out += `${splitTopLevel(head, ",").map((part) => scopeSelector(part, scope)).join(",")}{${body}}`;
    }
    i = k;
  }
  return out;
}

/**
 * Full safe-import pipeline: directional rules become logical properties, every selector is confined
 * to the section, and the whole stylesheet goes inside a project-scoped `@layer`. Unlayered rules win
 * over layered ones, so the site a section lands in keeps the last word even where a selector ties.
 */
export function isolateImportedStylesheet(
  rawCss: string,
  sourceProjectId: string,
): string {
  const trimmed = rawCss.trim();
  if (!trimmed) return "";
  const logical = toLogicalCssProperties(trimmed);
  const scoped = scopeCssToProject(logical, sourceProjectId);
  return wrapInCascadeLayer(scoped, layerNameFor(sourceProjectId));
}

/** One entry per source project whose CSS has to be shown on this canvas. */
export function importedStyleSheets(root: ForgeNode): { projectId: string; css: string }[] {
  const byProject = new Map<string, string>();
  const walk = (node: ForgeNode) => {
    const css = node.importedFrom?.css;
    const projectId = node.importedFrom?.projectId;
    if (projectId && css && css.trim() && !byProject.get(projectId)) byProject.set(projectId, css);
    for (const child of node.children) walk(child);
  };
  walk(root);
  return [...byProject].map(([projectId, css]) => ({ projectId, css: isolateImportedStylesheet(css, projectId) }));
}

/**
 * Reusable inline style preset for off-screen canvas sections so Chromium skips
 * unnecessary layout/paint work until the user scrolls near them.
 */
export const SECTION_PERF_STYLE = {
  contentVisibility: "auto",
  containIntrinsicSize: "auto 480px",
} as const;
