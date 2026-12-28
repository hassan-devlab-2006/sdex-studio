import type { ForgeNode, ForgeProject } from "./types";
import { ELEMENTS } from "./registry";
import { sanitizeProjectCodeFiles, sanitizeProjectCodeIssues } from "../codegen/code-files";

/**
 * AST validation and sanitising. The editor is the only writer today, but the
 * MCP/REST bridge will accept trees from outside, and imported JSON is the
 * easiest place to smuggle something into generated code. Everything that
 * leaves the editor (export, zip, bridge responses) goes through here first.
 */

export const LIMITS = {
  maxNodes: 20000,
  maxDepth: 64,
  maxChildren: 2000,
  maxString: 4000,
  maxName: 120,
};

// Double quotes are excluded on purpose: a style value lands inside class="..." in exported code, and a quote there breaks out.
const SAFE_STYLE_VALUE = /^[a-zA-Z0-9#%.,()/\-+*\s_:'[\]]*$/;
const DANGEROUS_VALUE = /javascript:|vbscript:|expression\s*\(|url\s*\(|<\/?script|on[a-z]+\s*=/i;
const SAFE_SRC = /^(\/(brandimg|brandlogos|emoji|mascots|characters|api\/img)\/[^\s"'<>`\\]{1,400}|\/api\/v1\/import\?asset=1&[^\s"'<>`\\]{1,1800}|data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]{8,})$/i;

const SAFE_KEY = /^(?!__proto__$|constructor$|prototype$)[A-Za-z][A-Za-z0-9_-]{0,40}$/;

export type ValidationIssue = { path: string; problem: string };

function clip(value: string, max = LIMITS.maxString): string {
  return value.length > max ? value.slice(0, max) : value;
}

/** A style value that cannot break out of a class string or inline style. */
export function safeStyleValue(value: string): string {
  if (!value) return "";
  if (DANGEROUS_VALUE.test(value)) return "";
  if (!SAFE_STYLE_VALUE.test(value)) {
    return value.replace(/[^a-zA-Z0-9#%.,()/\-+*\s_:'[\]]/g, "");
  }
  return value;
}

/**
 * gridColumns becomes a Tailwind class in the exported code, so only a plain count renders:
 * "repeat(4, 1fr)" exported as grid-cols-repeat(4,_1fr), which is not a class and does not compile.
 * A count is kept, a repeat() is reduced to its count, anything else is dropped on write.
 */
export function normalizeStyleValue(key: string, value: string): string {
  if (key !== "gridColumns") return value;
  const raw = value.trim();
  const plain = /^(\d{1,2})$/.exec(raw);
  const repeat = /^repeat\(\s*(\d{1,2})\s*[,)]/i.exec(raw);
  const n = Number((plain ?? repeat)?.[1] ?? NaN);
  return Number.isFinite(n) && n >= 1 && n <= 12 ? String(n) : "";
}

/** Image sources are limited to real image transports. */
export function safeImageSrc(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return SAFE_SRC.test(trimmed) ? trimmed : "";
}

/**
 * Sanitise a tree in place-ish (returns a new tree). Unknown node types are
 * dropped, over-long strings clipped, dangerous style values cleared.
 */
export function sanitizeNode(node: ForgeNode, depth = 0, counter = { count: 0 }): ForgeNode | null {
  if (depth > LIMITS.maxDepth) return null;
  counter.count += 1;
  if (counter.count > LIMITS.maxNodes) return null;
  if (!node || typeof node !== "object") return null;
  const def = ELEMENTS[node.type];
  if (!def) return null;

  const props: Record<string, string> = {};
  for (const [key, value] of Object.entries(node.props ?? {})) {
    if (typeof value !== "string" || !SAFE_KEY.test(key)) continue;
    props[key] = clip(value, key === "src" ? 2048 : node.type === "Character" && (key === "topTex" || key === "bottomTex") ? 60000 : LIMITS.maxString);
  }
  // Navigation props end up in links and exported code: keep them to plain route ids and safe URLs.
  for (const key of ["go", "toggle", "sendFeed", "chat"]) if (key in props && !/^[A-Za-z0-9_\-:./ ]{0,80}$/.test(props[key])) props[key] = "";
  // set is "key=value;key2=value2" and showIf is "key=value&!key2": they need = ; & ! so they get their own safe patterns.
  if ("set" in props && !/^[A-Za-z0-9_\-:./ =;]{0,160}$/.test(props.set)) props.set = "";
  if ("init" in props && !/^[A-Za-z0-9_\-:./ =;]{0,300}$/.test(props.init)) props.init = "";
  if ("search" in props && !/^[A-Za-z0-9_\-]{0,60}$/.test(props.search)) props.search = "";
  if ("searchKey" in props && !/^[A-Za-z0-9_\-]{0,60}$/.test(props.searchKey)) props.searchKey = "";
  if ("bind" in props && !/^[A-Za-z0-9_\-]{0,60}$/.test(props.bind)) props.bind = "";
  if ("showIf" in props && !/^[A-Za-z0-9_\-:./ =&!]{0,160}$/.test(props.showIf)) props.showIf = "";
  if ("href" in props && !/^(https?:\/\/[^\s"'<>`]{1,500}|\/(?!\/)[^\s"'<>`]{0,200}|#[A-Za-z0-9_\-]{0,80}|mailto:[^\s"'<>`]{1,200})$/i.test(props.href)) props.href = "";
  if (node.type === "Image") props.src = safeImageSrc(props.src ?? "");
  if (node.type === "Heading" && "level" in props && !/^h[1-6]$/.test(props.level)) props.level = "h2";
  if (node.type === "Character") {
    for (const key of Object.keys(props)) {
      if (key === "topTex" || key === "bottomTex") {
        if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]*$/.test(props[key])) props[key] = "";
      } else if (/color$|^skin$|^hair$/i.test(key)) {
        if (!/^#[0-9a-fA-F]{3,8}$/.test(props[key])) props[key] = "";
      } else {
        props[key] = props[key].replace(/[^a-zA-Z0-9.\-]/g, "");
      }
    }
  }

  const style: Record<string, string> = {};
  for (const [key, value] of Object.entries(node.style ?? {})) {
    if (typeof value !== "string" || !SAFE_KEY.test(key)) continue;
    style[key] = normalizeStyleValue(key, safeStyleValue(clip(value, 400)));
  }

  const children: ForgeNode[] = [];
  for (const child of (node.children ?? []).slice(0, LIMITS.maxChildren)) {
    const clean = sanitizeNode(child, depth + 1, counter);
    if (clean) children.push(clean);
  }

  // A group's record of the slots its children came from is part of the document: ids only, so it
  // gets the same treatment as an id and nothing free-form comes back from a saved file.
  let origin: ForgeNode["origin"];
  const rawOrigin = node.origin as ForgeNode["origin"] | undefined;
  if (rawOrigin && typeof rawOrigin === "object" && typeof rawOrigin.parentId === "string" && Array.isArray(rawOrigin.order)) {
    const order = rawOrigin.order
      .filter((id): id is string => typeof id === "string" && id.length > 0)
      .slice(0, LIMITS.maxChildren)
      .map((id) => clip(id, 80));
    if (order.length) origin = { parentId: clip(rawOrigin.parentId, 80), order };
  }

  // Which project a block came from, and the stylesheet it brought. Only the shape is kept: a project
  // id that could not be an id, and CSS that could close the `<style>` element it is written into,
  // are dropped rather than carried into a page.
  let importedFrom: ForgeNode["importedFrom"];
  const rawImported = node.importedFrom as ForgeNode["importedFrom"] | undefined;
  if (rawImported && typeof rawImported === "object" && typeof rawImported.projectId === "string") {
    const projectId = clip(rawImported.projectId, 80);
    if (/^[A-Za-z0-9_-]{1,80}$/.test(projectId)) {
      const css = typeof rawImported.css === "string" ? clip(rawImported.css, 20000) : "";
      const safeCss = css && !/<\/|@import/i.test(css) ? css : "";
      importedFrom = { projectId, ...(safeCss ? { css: safeCss } : {}) };
    }
  }

  return {
    id: clip(String(node.id ?? ""), 80) || `n_${counter.count}`,
    type: node.type,
    name: clip(String(node.name ?? def.label), LIMITS.maxName),
    props,
    style,
    children,
    ...(typeof node.order === "string" && node.order ? { order: clip(node.order, 40) } : {}),
    ...(origin ? { origin } : {}),
    ...(importedFrom ? { importedFrom } : {}),
  };
}

export function sanitizeProject(project: ForgeProject): ForgeProject {
  const ast = sanitizeNode(project.ast);
  const codeFiles = project.codeFiles === undefined ? undefined : (sanitizeProjectCodeFiles(project.codeFiles)?.files ?? {});
  const codeFileIssues = project.codeFileIssues === undefined ? undefined : (sanitizeProjectCodeIssues(project.codeFileIssues) ?? {});
  return {
    ...project,
    ast: ast ?? {
      id: "page_root",
      type: "Page",
      name: "Page",
      props: {},
      style: { width: "100%", minHeight: "100%", background: "#0a0a0d", color: "#f2f2f4" },
      children: [],
    },
    ...(codeFiles === undefined ? {} : { codeFiles }),
    ...(codeFileIssues === undefined ? {} : { codeFileIssues }),
  };
}

/** Structural check, for the bridge and for import. Returns human-readable issues. */
export function validateNode(node: unknown, path = "root", depth = 0, issues: ValidationIssue[] = []): ValidationIssue[] {
  return validateNodeInTree(node, path, depth, issues, { ids: new Set<string>(), nodes: 0, limitReported: false });
}

type ValidationState = { ids: Set<string>; nodes: number; limitReported: boolean };

function reportNodeLimit(path: string, issues: ValidationIssue[], state: ValidationState): void {
  if (state.limitReported) return;
  issues.push({ path, problem: `more than ${LIMITS.maxNodes} nodes` });
  state.limitReported = true;
}

function validateNodeInTree(node: unknown, path: string, depth: number, issues: ValidationIssue[], state: ValidationState): ValidationIssue[] {
  if (state.nodes >= LIMITS.maxNodes) {
    reportNodeLimit(path, issues, state);
    return issues;
  }
  state.nodes += 1;
  if (depth > LIMITS.maxDepth) {
    issues.push({ path, problem: `deeper than ${LIMITS.maxDepth} levels` });
    return issues;
  }
  if (!node || typeof node !== "object") {
    issues.push({ path, problem: "not an object" });
    return issues;
  }
  const candidate = node as Partial<ForgeNode>;
  if (typeof candidate.type !== "string" || !ELEMENTS[candidate.type]) {
    issues.push({ path, problem: `unknown node type ${String(candidate.type)}` });
  }
  if (typeof candidate.id !== "string" || !candidate.id) {
    issues.push({ path, problem: "missing id" });
  } else if (state.ids.has(candidate.id)) {
    issues.push({ path, problem: `duplicate id ${candidate.id}` });
  } else {
    state.ids.add(candidate.id);
  }
  for (const [key, value] of Object.entries(candidate.style ?? {})) {
    if (typeof value !== "string") {
      issues.push({ path: `${path}.style.${key}`, problem: "style value is not a string" });
      continue;
    }
    if (DANGEROUS_VALUE.test(value)) {
      issues.push({ path: `${path}.style.${key}`, problem: "dangerous style value" });
    }
    if (value.length > 400) {
      issues.push({ path: `${path}.style.${key}`, problem: "style value too long" });
    }
    if (key === "gridColumns" && normalizeStyleValue(key, value) !== value) {
      issues.push({ path: `${path}.style.${key}`, problem: "gridColumns must be a column count, 1 to 12; it is normalised on write" });
    }
  }
  if (candidate.type === "Image" && candidate.props?.src && !SAFE_SRC.test(candidate.props.src)) {
    issues.push({ path: `${path}.props.src`, problem: "image source not allowed" });
  }
  if (!Array.isArray(candidate.children)) {
    issues.push({ path, problem: "children is not an array" });
    return issues;
  }
  if (candidate.children.length > LIMITS.maxChildren) {
    issues.push({ path, problem: `more than ${LIMITS.maxChildren} children` });
  }
  const childCount = Math.min(candidate.children.length, LIMITS.maxChildren);
  for (let index = 0; index < childCount; index += 1) {
    if (state.nodes >= LIMITS.maxNodes) {
      reportNodeLimit(`${path}.children[${index}]`, issues, state);
      break;
    }
    validateNodeInTree(candidate.children[index], `${path}.children[${index}]`, depth + 1, issues, state);
  }
  return issues;
}

export function validateProject(project: unknown): { ok: boolean; issues: ValidationIssue[]; nodes: number } {
  const issues: ValidationIssue[] = [];
  if (!project || typeof project !== "object") {
    return { ok: false, issues: [{ path: "root", problem: "project is not an object" }], nodes: 0 };
  }
  const candidate = project as Partial<ForgeProject>;
  if (typeof candidate.name !== "string" || !candidate.name.trim()) {
    issues.push({ path: "name", problem: "missing project name" });
  }
  if (!candidate.ast) {
    issues.push({ path: "ast", problem: "missing ast" });
    return { ok: false, issues, nodes: 0 };
  }
  validateNode(candidate.ast, "ast", 0, issues);
  const nodes = countNodesSafe(candidate.ast);
  if (nodes > LIMITS.maxNodes) {
    issues.push({ path: "ast", problem: `more than ${LIMITS.maxNodes} nodes` });
  }
  return { ok: issues.length === 0, issues, nodes };
}

function countNodesSafe(node: unknown): number {
  const stack: unknown[] = [node];
  const limit = LIMITS.maxNodes * 2;
  let count = 0;
  while (stack.length && count <= limit) {
    const current = stack.pop();
    if (!current || typeof current !== "object") continue;
    count += 1;
    if (count > limit) break;
    const children = (current as Partial<ForgeNode>).children;
    if (!Array.isArray(children)) continue;
    const available = Math.max(0, limit + 1 - count - stack.length);
    const childCount = Math.min(children.length, available);
    for (let index = 0; index < childCount; index += 1) stack.push(children[index]);
  }
  return count;
}
