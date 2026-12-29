import ts from "typescript";
import type { ForgeNode, ForgeProject } from "../ast/types";
import { ELEMENTS } from "../ast/registry";
import { safeImageSrc, safeStyleValue, sanitizeProject } from "../ast/validate";
import { getExportFiles } from "./export-cache";
import { projectRouteFiles, sectionComponents } from "./react";
import { styleToClasses } from "../ast/style";

export type CodeCanvasSyncResult =
  | { ok: true; project: ForgeProject; changedNodes: number; changedPaths: string[] }
  | { ok: false; message: string };

export type CodeCanvasBatchSyncResult = {
  project: ForgeProject;
  changedNodes: number;
  syncedPaths: string[];
  retainedPaths: string[];
  preservedPaths: string[];
  reasons: Record<string, string>;
};

const TEXT_TYPES = new Set(["Text", "Heading", "Button", "Badge"]);
const STATIC_TYPES = new Set([
  "Page", "Section", "Box", "Row", "Stack", "Grid", "Card",
  "Text", "Heading", "Button", "Badge", "Image", "Divider", "Icon",
]);
const INTERACTIVE_PROPS = new Set([
  "showIf", "searchKey", "toggle", "set", "cartAdd", "cartClear", "cartCount",
  "cartTotal", "cartList", "chat", "feed", "sendFeed",
]);

function fail(message: string): CodeCanvasSyncResult {
  return { ok: false, message: `${message} No visual changes were applied; your code override was left in place.` };
}

function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b));
    return `{${entries.map(([key, child]) => `${JSON.stringify(key)}:${stable(child)}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "undefined";
}

function equivalentTypeScript(left: string, right: string, path: string, componentName: string): boolean {
  const parse = (text: string) => ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const a = parse(left), b = parse(right);
  const da = (a as ts.SourceFile & { parseDiagnostics: readonly ts.Diagnostic[] }).parseDiagnostics;
  const db = (b as ts.SourceFile & { parseDiagnostics: readonly ts.Diagnostic[] }).parseDiagnostics;
  if (da.length || db.length) return false;
  const signature = (text: string) => {
    const source = parse(text);
    const root = jsxRootFor(source, componentName);
    const isInsideRoot = (node: ts.Node) => {
      for (let current: ts.Node | undefined = node; current; current = current.parent) if (current === root) return true;
      return false;
    };
    const visit = (node: ts.Node): string => {
      if (ts.isJsxText(node)) {
        // TypeScript's getText() removes leading whitespace even from meaningful
        // JSX text. getFullText() retains both content and whitespace between tags.
        const value = node.getFullText(source);
        // JSX ignores whitespace-only text across line breaks, but a space between
        // adjacent elements on the same line can render and must not be erased.
        const formatting = node.containsOnlyTriviaWhiteSpaces && /[\r\n]/.test(value);
        return `${node.kind}:${formatting ? "<jsx-formatting-whitespace>" : JSON.stringify(value)}`;
      }
      if (ts.isJsxAttributes(node)) {
        // Attribute order is not meaningful in JSX; internal ids in the generated
        // component are validated by the tree mapper, then ignored here so new nodes
        // can receive Canvas ids after their first successful sync.
        const properties = node.properties.filter((property) =>
          !(root && isInsideRoot(property) && ts.isJsxAttribute(property) && property.name.getText(source) === "data-forge-id"),
        );
        return `${node.kind}{${properties.map(visit).sort().join("|")}}`;
      }
      if (ts.isToken(node) && node.getChildCount(source) === 0) {
        return `${node.kind}:${JSON.stringify(node.getText(source))}`;
      }
      const children: string[] = [];
      node.forEachChild((child) => { if (!isJsxComment(child, source)) children.push(visit(child)); });
      return `${node.kind}[${children.join("")}]`;
    };
    // Compare parsed syntax, not trivia: user comments remain in the source override,
    // while JSX text and the syntax tree (including ASI) stay exact.
    return visit(source);
  };
  return signature(left) === signature(right);
}

function inspectStaticTree(node: ForgeNode, ids: Set<string>, allowRouteProps = false): string | null {
  if (ids.has(node.id)) return "This project's blocks do not have unique IDs, so code edits cannot be mapped safely.";
  ids.add(node.id);
  if (!STATIC_TYPES.has(node.type)) return `Canvas sync is not available for ${node.type} blocks yet.`;
  if (node.type === "Input") return "Canvas sync is currently limited to static projects without inputs or interactive behavior.";
  if (Object.keys(node.props).some((key) => INTERACTIVE_PROPS.has(key) && Boolean(node.props[key]))) {
    return "Canvas sync is currently limited to static projects without interactions, conditions, or cart/chat widgets.";
  }
  if (!allowRouteProps && (node.props.view || node.props.go)) return "Canvas sync is currently limited to single-view projects without route links.";
  if (TEXT_TYPES.has(node.type) && node.children.length) {
    return "Text blocks that also contain nested blocks cannot be synced from code yet.";
  }
  for (const child of node.children) {
    const issue = inspectStaticTree(child, ids, allowRouteProps);
    if (issue) return issue;
  }
  return null;
}

function projectForRoute(project: ForgeProject, view: string): ForgeProject {
  const visible = (node: ForgeNode): ForgeNode | null => {
    if (node.props.view && !node.props.view.split("|").includes(view)) return null;
    return { ...node, children: node.children.map(visible).filter((child): child is ForgeNode => child !== null) };
  };
  return { ...project, ast: visible(project.ast)! };
}

function tagFor(node: ForgeNode): string {
  if (node.type === "Heading") return /^h[1-6]$/.test(node.props.level ?? "") ? node.props.level! : "h2";
  if (node.type === "Image" && node.props.src) return "img";
  return ELEMENTS[node.type]?.tag ?? "div";
}

type JsxNode = ts.JsxElement | ts.JsxSelfClosingElement;

function isJsxNode(node: ts.Node): node is JsxNode {
  return ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node);
}

function jsxRootFor(source: ts.SourceFile, functionName: string): JsxNode | null {
  const declarations: ts.FunctionDeclaration[] = [];
  const collect = (node: ts.Node) => {
    if (ts.isFunctionDeclaration(node) && node.name?.text === functionName) declarations.push(node);
    node.forEachChild(collect);
  };
  collect(source);
  if (declarations.length !== 1) return null;

  const returns: ts.ReturnStatement[] = [];
  const visit = (node: ts.Node) => {
    if (node !== declarations[0] && (ts.isFunctionLike(node) || ts.isClassLike(node))) return;
    if (ts.isReturnStatement(node)) {
      returns.push(node);
      return;
    }
    node.forEachChild(visit);
  };
  visit(declarations[0]!);
  if (returns.length !== 1 || !returns[0]!.expression) return null;
  let expression = returns[0]!.expression!;
  while (ts.isParenthesizedExpression(expression)) expression = expression.expression;
  return isJsxNode(expression) ? expression : null;
}

function tagNameOf(node: JsxNode): string {
  return ts.isJsxElement(node) ? node.openingElement.tagName.getText() : node.tagName.getText();
}

function isJsxComment(node: ts.Node, source: ts.SourceFile): boolean {
  return ts.isJsxExpression(node) && !node.expression && /^\{\s*\/\*[\s\S]*?\*\/\s*\}$/.test(node.getFullText(source));
}
function directJsxChildren(node: JsxNode, source?: ts.SourceFile): JsxNode[] {
  if (ts.isJsxSelfClosingElement(node)) return [];
  return node.children.filter((child): child is JsxNode => isJsxNode(child) && !(source && isJsxComment(child, source)));
}

function unwrapRouteLink(node: JsxNode, source: ts.SourceFile): JsxNode | null {
  if (tagNameOf(node) !== "Link") return node;
  if (!ts.isJsxElement(node)) return null;
  const children = directJsxChildren(node, source);
  const hasUnexpectedContent = node.children.some((child) =>
    !isJsxNode(child) && !isJsxComment(child, source) && !(ts.isJsxText(child) && child.getFullText(source).trim() === ""),
  );
  return children.length === 1 && !hasUnexpectedContent ? children[0]! : null;
}

function literalText(node: ts.JsxElement, source: ts.SourceFile): string | null {
  const meaningful = node.children.filter((child) => !isJsxComment(child, source));
  if (meaningful.length === 0) return "";
  if (meaningful.length !== 1) return null;
  const child = meaningful[0]!;
  if (ts.isJsxText(child)) return child.getFullText(source);
  if (ts.isJsxExpression(child) && child.expression && ts.isStringLiteralLike(child.expression)) return child.expression.text;
  return null;
}

function staticAttribute(node: JsxNode, source: ts.SourceFile, name: string): string | null {
  const opening = ts.isJsxElement(node) ? node.openingElement : node;
  const matches = opening.attributes.properties.filter((attribute): attribute is ts.JsxAttribute =>
    ts.isJsxAttribute(attribute) && attribute.name.getText(source) === name,
  );
  if (matches.length > 1) return null;
  const initializer = matches[0]?.initializer;
  if (!initializer) return matches.length ? "" : "";
  if (ts.isStringLiteral(initializer) || ts.isNoSubstitutionTemplateLiteral(initializer)) return initializer.text;
  if (ts.isJsxExpression(initializer) && initializer.expression && ts.isStringLiteralLike(initializer.expression)) return initializer.expression.text;
  return null;
}

function hasJsxAttribute(node: JsxNode, source: ts.SourceFile, name: string): boolean {
  const opening = ts.isJsxElement(node) ? node.openingElement : node;
  return opening.attributes.properties.some((attribute) => ts.isJsxAttribute(attribute) && attribute.name.getText(source) === name);
}

function forgeIdentity(node: JsxNode, source: ts.SourceFile): { ok: true; id: string | null } | { ok: false } {
  const opening = ts.isJsxElement(node) ? node.openingElement : node;
  const matches = opening.attributes.properties.filter((attribute) =>
    ts.isJsxAttribute(attribute) && attribute.name.getText(source) === "data-forge-id",
  );
  if (!matches.length) return { ok: true, id: null };
  if (matches.length !== 1) return { ok: false };
  const initializer = (matches[0] as ts.JsxAttribute).initializer;
  if (!initializer || !ts.isStringLiteral(initializer) || !initializer.text) return { ok: false };
  return { ok: true, id: initializer.text };
}

function staticTypeForJsx(node: JsxNode, source: ts.SourceFile): string | null {
  const tag = tagNameOf(node);
  if (/^h[1-6]$/.test(tag)) return "Heading";
  if (tag === "img") return "Image";
  if (tag === "div" && staticAttribute(node, source, "role") === "img") return "Image";
  // The div tag is intentionally represented as a generic Box. Parsed classes still
  // preserve flex/grid layout, while nested children remain individually editable.
  if (tag === "div") return "Box";
  const matches = Object.entries(ELEMENTS).filter(([type, definition]) =>
    type !== "Page" && STATIC_TYPES.has(type) && definition.tag === tag,
  );
  return matches.length === 1 ? matches[0]![0] : null;
}

function staticStyleForJsx(node: JsxNode, source: ts.SourceFile): ForgeNode["style"] | null {
  const classResult = editedClassName(node, source);
  if ("issue" in classResult) return null;
  const style: ForgeNode["style"] = {};
  for (const token of classResult.value.split(/\s+/).filter(Boolean)) {
    const parsed = parseSyncClass(token);
    if (!parsed || style[parsed.key] !== undefined) return null;
    style[parsed.key] = parsed.value;
  }
  // Only infer values for classes with exact reverse mappings. Unknown utilities,
  // variants and conflicting declarations stay in the original Code override.
  if (classNamesForStyle(style).join(" ") !== classResult.value.trim().replace(/\s+/g, " ")) return null;
  return style;
}

type SyncStyleKey = string;
type TextEdit = Map<string, string>;
type PropEdit = Map<string, Record<string, string>>;
type StyleEdit = Map<string, Record<string, string | null>>;
type StructureEdit = Map<string, ForgeNode[]>;
type ParsedClass = { key: SyncStyleKey; value: string };

const HEX_COLOR = /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i;
const SIMPLE_LENGTH = /^(?:0|(?:\d+(?:\.\d+)?)(?:px|rem|em|%|vw|vh|vmin|vmax|ch|ex))$/i;
const SAFE_SYNC_VALUE = /^[a-zA-Z0-9#%.,()/\-+* _:'\[\]]+$/;
const COLOR_VALUE = /^(?:#[\da-f]{3,8}|(?:rgb|hsl)a?\([\w\s.,%/+-]+\)|[a-zA-Z]{3,24}|var\(--[\w-]+\))$/i;

function decodedClassValue(value: string): string | null {
  const decoded = value.replace(/_/g, " ");
  if (!decoded || !SAFE_SYNC_VALUE.test(decoded) || safeStyleValue(decoded) !== decoded) return null;
  return decoded;
}

function arbitrary(token: string, prefix: string, key: string): ParsedClass | null {
  // Prefixes are a fixed allowlist of literal Tailwind prefixes, not user input.
  const match = new RegExp(`^${prefix}-\\[(.+)\\]$`).exec(token);
  if (!match) return null;
  const value = decodedClassValue(match[1]!);
  return value === null ? null : { key, value };
}

const CHOICE_CLASSES: Record<string, ParsedClass> = {
  flex: { key: "display", value: "flex" }, grid: { key: "display", value: "grid" }, block: { key: "display", value: "block" },
  "inline-block": { key: "display", value: "inline-block" }, hidden: { key: "display", value: "none" },
  "flex-row": { key: "flexDirection", value: "row" }, "flex-col": { key: "flexDirection", value: "column" },
  "items-start": { key: "alignItems", value: "flex-start" }, "items-center": { key: "alignItems", value: "center" },
  "items-end": { key: "alignItems", value: "flex-end" }, "items-stretch": { key: "alignItems", value: "stretch" }, "items-baseline": { key: "alignItems", value: "baseline" },
  "justify-start": { key: "justifyContent", value: "flex-start" }, "justify-center": { key: "justifyContent", value: "center" },
  "justify-end": { key: "justifyContent", value: "flex-end" }, "justify-between": { key: "justifyContent", value: "space-between" }, "justify-around": { key: "justifyContent", value: "space-around" },
  "flex-wrap": { key: "flexWrap", value: "wrap" }, "flex-nowrap": { key: "flexWrap", value: "nowrap" },
  "text-left": { key: "textAlign", value: "left" }, "text-center": { key: "textAlign", value: "center" }, "text-right": { key: "textAlign", value: "right" }, "text-justify": { key: "textAlign", value: "justify" },
  uppercase: { key: "textTransform", value: "uppercase" }, lowercase: { key: "textTransform", value: "lowercase" }, capitalize: { key: "textTransform", value: "capitalize" },
  "overflow-hidden": { key: "overflow", value: "hidden" }, "overflow-auto": { key: "overflow", value: "auto" }, "overflow-visible": { key: "overflow", value: "visible" },
  relative: { key: "position", value: "relative" }, absolute: { key: "position", value: "absolute" }, fixed: { key: "position", value: "fixed" }, sticky: { key: "position", value: "sticky" },
  "flex-1": { key: "flex", value: "1" }, "flex-auto": { key: "flex", value: "auto" }, "flex-none": { key: "flex", value: "none" },
  "cursor-pointer": { key: "cursor", value: "pointer" }, "cursor-default": { key: "cursor", value: "default" },
  "whitespace-nowrap": { key: "whiteSpace", value: "nowrap" }, "whitespace-normal": { key: "whiteSpace", value: "normal" }, "whitespace-pre": { key: "whiteSpace", value: "pre" },
  "object-cover": { key: "objectFit", value: "cover" }, "object-contain": { key: "objectFit", value: "contain" }, "object-fill": { key: "objectFit", value: "fill" }, "object-none": { key: "objectFit", value: "none" },
};

function parseSyncClass(token: string): ParsedClass | null {
  const choice = CHOICE_CLASSES[token];
  if (choice) return choice;
  const fixed: [string, string][] = [
    ["bg", "background"], ["p", "padding"], ["px", "paddingX"], ["py", "paddingY"], ["pt", "paddingTop"], ["pr", "paddingRight"], ["pb", "paddingBottom"], ["pl", "paddingLeft"],
    ["m", "margin"], ["mt", "marginTop"], ["mr", "marginRight"], ["mb", "marginBottom"], ["ml", "marginLeft"], ["gap", "gap"], ["w", "width"], ["h", "height"], ["min-h", "minHeight"], ["max-w", "maxWidth"],
    ["rounded", "borderRadius"], ["object", "objectPosition"], ["font", "fontWeight"], ["leading", "lineHeight"], ["tracking", "letterSpacing"],
    ["opacity", "opacity"], ["top", "top"], ["right", "right"], ["bottom", "bottom"], ["left", "left"], ["shadow", "boxShadow"], ["backdrop-blur", "backdropFilter"],
  ];
  for (const [prefix, key] of fixed) {
    const parsed = arbitrary(token, prefix, key);
    if (parsed) {
      if (["padding", "paddingX", "paddingY", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "margin", "marginTop", "marginRight", "marginBottom", "marginLeft", "gap", "width", "height", "minHeight", "maxWidth", "borderRadius", "top", "right", "bottom", "left"].includes(key)
        && !(SIMPLE_LENGTH.test(parsed.value) || (key === "width" && parsed.value === "auto"))) return null;
      if (key === "fontWeight" && !(/^(?:[1-9]00|normal|bold|lighter|bolder)$/.test(parsed.value))) return null;
      if (key === "opacity" && !/^(?:0|1|0?\.\d+|\d{1,3}%)$/.test(parsed.value)) return null;
      return parsed;
    }
  }
  const colorBackground = arbitrary(token, "bg", "background");
  if (colorBackground && (COLOR_VALUE.test(colorBackground.value) || /^(?:linear|radial|conic)-gradient\(.+\)$/i.test(colorBackground.value))) return colorBackground;
  const textValue = arbitrary(token, "text", "color");
  if (textValue && COLOR_VALUE.test(textValue.value)) return textValue;
  const fontSize = arbitrary(token, "text", "fontSize");
  if (fontSize && SIMPLE_LENGTH.test(fontSize.value)) return fontSize;
  const borderValue = arbitrary(token, "border", "borderWidth");
  if (borderValue && SIMPLE_LENGTH.test(borderValue.value)) return borderValue;
  const borderColor = arbitrary(token, "border", "borderColor");
  if (borderColor && COLOR_VALUE.test(borderColor.value)) return borderColor;
  for (const [prefix, key] of [["border-t", "borderTopWidth"], ["border-r", "borderRightWidth"], ["border-b", "borderBottomWidth"], ["border-l", "borderLeftWidth"]] as const) {
    const parsed = arbitrary(token, prefix, key);
    if (parsed && SIMPLE_LENGTH.test(parsed.value)) return parsed;
  }
  const family = /^\[font-family:(.+)\]$/.exec(token);
  if (family) {
    const value = decodedClassValue(family[1]!);
    if (value !== null) return { key: "fontFamily", value };
  }
  const direction = /^\[direction:(ltr|rtl|auto)\]$/.exec(token);
  if (direction) return { key: "direction", value: direction[1]! };
  const columns = /^grid-cols-(\d{1,2})$/.exec(token);
  if (columns && Number(columns[1]) >= 1 && Number(columns[1]) <= 12) return { key: "gridColumns", value: columns[1]! };
  return null;
}

function classNamesForStyle(style: ForgeNode["style"]): string[] {
  // Keep this in lockstep with the escaping used by attrs() in the generated React code.
  return styleToClasses(style).replace(/[^a-zA-Z0-9_\-\[\]:./%#(),!&+*=@~ ]/g, "").replace(/\s+/g, " ").trim().split(/\s+/).filter(Boolean);
}

function editedClassName(node: JsxNode, source: ts.SourceFile): { value: string } | { issue: string } {
  const opening = ts.isJsxElement(node) ? node.openingElement : node;
  const attributes = opening.attributes.properties.filter((attribute): attribute is ts.JsxAttribute =>
    ts.isJsxAttribute(attribute) && attribute.name.getText(source) === "className",
  );
  if (attributes.length > 1) return { issue: "The generated element has more than one className attribute." };
  if (!attributes.length) return { value: "" };
  const initializer = attributes[0]!.initializer;
  if (!initializer || !ts.isStringLiteral(initializer)) {
    return { issue: "Only a plain className string is supported for visual style sync; JSX class expressions stay code-only." };
  }
  return { value: initializer.text };
}

function classOwners(node: ForgeNode, token: string): string[] {
  return Object.entries(node.style)
    .filter(([key, value]) => classNamesForStyle({ [key]: value }).includes(token))
    .map(([key]) => key);
}

function collectStyleEdit(node: ForgeNode, jsx: JsxNode, source: ts.SourceFile, edits: StyleEdit): string | null {
  const nextClassName = editedClassName(jsx, source);
  if ("issue" in nextClassName) return nextClassName.issue;
  const before = classNamesForStyle(node.style);
  const after = nextClassName.value.split(/\s+/).filter(Boolean);
  const removed = before.filter((token) => !after.includes(token));
  const added = after.filter((token) => !before.includes(token));
  if (!removed.length && !added.length) return null;

  const changes: Record<string, string | null> = {};
  const removedKeys = new Set<string>();
  const addedKeys = new Set<string>();
  for (const token of removed) {
    const parsed = parseSyncClass(token);
    if (!parsed) return "This style class has no safe reverse mapping to a visual property; keep the edit code-only.";
    const owners = classOwners(node, token);
    if (owners.length !== 1 || owners[0] !== parsed.key || node.style[parsed.key] === undefined) {
      return "This style class cannot be mapped to exactly one visual property, so it stays code-only.";
    }
    if (removedKeys.has(parsed.key)) return "Only one edit per visual style property on a block can sync at a time.";
    removedKeys.add(parsed.key);
    changes[parsed.key] = null;
  }
  for (const token of added) {
    const parsed = parseSyncClass(token);
    if (!parsed) return "This style class has no safe reverse mapping to a visual property; keep the edit code-only.";
    if (addedKeys.has(parsed.key)) return "Only one edit per visual style property on a block can sync at a time.";
    addedKeys.add(parsed.key);
    changes[parsed.key] = parsed.value;
  }

  for (const token of added) {
    const parsed = parseSyncClass(token)!;
    if (node.style[parsed.key] !== undefined && !removed.some((oldToken) => parseSyncClass(oldToken)?.key === parsed.key)) {
      return `Replace the existing ${parsed.key} class instead of adding a second one; ambiguous duplicate style classes stay code-only.`;
    }
  }
  edits.set(node.id, changes);
  return null;
}

function collectPropEdits(visualNode: ForgeNode, jsxNode: JsxNode, source: ts.SourceFile, edits: PropEdit): string | null {
  const changes: Record<string, string> = {};
  if (visualNode.type === "Heading") {
    const level = tagNameOf(jsxNode);
    if (!/^h[1-6]$/.test(level)) return `The heading “${visualNode.name}” must use an h1–h6 tag to sync its level.`;
    if (level !== (visualNode.props.level ?? "h2")) changes.level = level;
  }
  if (visualNode.type === "Image") {
    const tag = tagNameOf(jsxNode);
    if (tag !== "img" && tag !== "div") return `The image “${visualNode.name}” must remain an img or the generated empty-image div.`;
    const src = tag === "img" ? staticAttribute(jsxNode, source, "src") : "";
    const alt = tag === "img" ? staticAttribute(jsxNode, source, "alt") : staticAttribute(jsxNode, source, "aria-label");
    if (src === null || alt === null) return `Image source and alt text must be plain string attributes for “${visualNode.name}”.`;
    if (src && !safeImageSrc(src)) return `The image source for “${visualNode.name}” is not a safe local or image data URL.`;
    const nextAlt = alt || "Image";
    if (src !== (visualNode.props.src ?? "")) changes.src = src;
    if (nextAlt !== (visualNode.props.alt ?? "Image")) changes.alt = nextAlt;
  }
  if (Object.keys(changes).length) edits.set(visualNode.id, { ...(edits.get(visualNode.id) ?? {}), ...changes });
  return null;
}

function staticNodeFromJsx(jsx: JsxNode, source: ts.SourceFile): ForgeNode | null {
  // New nodes receive an id from the AST after sync; user-supplied ids are not trusted.
  if (hasJsxAttribute(jsx, source, "data-forge-id")) return null;
  const type = staticTypeForJsx(jsx, source);
  if (!type) return null;
  const definition = ELEMENTS[type];
  if (!definition || !STATIC_TYPES.has(type)) return null;
  if (INTERACTIVE_PROPS.size && (ts.isJsxElement(jsx) && jsx.children.some((c) => !ts.isJsxText(c) && !isJsxNode(c) && !(ts.isJsxExpression(c) && !c.expression)))) {
    return null;
  }
  const props: Record<string, string> = { ...(definition.defaults.props ?? {}) };
  const style = staticStyleForJsx(jsx, source);
  if (!style) return null;
  const node: ForgeNode = { id: `code_${Math.random().toString(36).slice(2, 11)}`, type, name: definition.label, props, style, children: [] };
  if (ts.isJsxElement(jsx) && !TEXT_TYPES.has(type)
    && jsx.children.some((child) => ts.isJsxText(child) && child.getFullText(source).trim() !== "")) return null;
  if (TEXT_TYPES.has(type)) {
    if (!ts.isJsxElement(jsx)) return null;
    const text = literalText(jsx, source);
    if (text === null || /[\r\n]/.test(text)) return null;
    props.text = text;
    if (type === "Heading") props.level = tagNameOf(jsx);
    if (type === "Button") {
      const buttonType = staticAttribute(jsx, source, "type");
      if (buttonType && !["button", "submit", "reset"].includes(buttonType)) return null;
      props.codeButtonType = buttonType ?? "";
    }
  } else if (type === "Image") {
    const tag = tagNameOf(jsx);
    const src = tag === "img" ? staticAttribute(jsx, source, "src") : "";
    const altName = tag === "img" ? "alt" : "aria-label";
    const alt = staticAttribute(jsx, source, altName);
    if (src === null || alt === null || (src && !safeImageSrc(src))) return null;
    if (tag === "img" && !src) return null;
    if (tag === "div" && (staticAttribute(jsx, source, "role") !== "img" || alt === "")) return null;
    props.src = src;
    props.alt = alt;
    const opening = ts.isJsxElement(jsx) ? jsx.openingElement : jsx;
    const hasAlt = opening.attributes.properties.some((attribute) => ts.isJsxAttribute(attribute) && attribute.name.getText(source) === "alt");
    if (tag === "img" && !hasAlt) props.codeAltPresent = "false";
    const referrerPolicy = staticAttribute(jsx, source, "referrerPolicy");
    const loading = staticAttribute(jsx, source, "loading");
    if (referrerPolicy && !["no-referrer", "no-referrer-when-downgrade", "same-origin", "origin", "strict-origin", "strict-origin-when-cross-origin", "origin-when-cross-origin", "unsafe-url"].includes(referrerPolicy)) return null;
    if (loading && !["lazy", "eager"].includes(loading)) return null;
    props.codeReferrerPolicy = referrerPolicy ?? "";
    props.codeLoading = loading ?? "";
  } else if (ts.isJsxElement(jsx)) {
    const kids = directJsxChildren(jsx);
    for (const child of kids) { const converted = staticNodeFromJsx(child, source); if (!converted) return null; node.children.push(converted); }
    if (jsx.children.some((child) => ts.isJsxExpression(child) && !!child.expression)) return null;
  }
  if (!definition.container && node.children.length) return null;
  return node;
}
function collectVisualEdits(
  visualNode: ForgeNode,
  jsxNode: JsxNode,
  source: ts.SourceFile,
  textEdits: TextEdit,
  propEdits: PropEdit,
  styleEdits: StyleEdit,
  structureEdits: StructureEdit,
  allowRouteLinks = false,
): string | null {
  const identity = forgeIdentity(jsxNode, source);
  if (!identity.ok || identity.id !== visualNode.id) {
    return `The element “${visualNode.name}” is missing its original stable data-forge-id or its identity changed; this edit cannot be mapped safely.`;
  }
  const name = tagNameOf(jsxNode);
  if (visualNode.type === "Icon") return name === "svg" ? null : `The icon “${visualNode.name}” must remain an unchanged generated SVG.`;
  const expected = tagFor(visualNode);
  const tagMatches = visualNode.type === "Heading"
    ? /^h[1-6]$/.test(name)
    : visualNode.type === "Image" ? name === "img" || name === "div" : name === expected;
  if (!tagMatches) return `Code changed the element for “${visualNode.name}” from <${expected}> to <${name}>; element types are not supported for sync yet.`;
  const propIssue = collectPropEdits(visualNode, jsxNode, source, propEdits);
  if (propIssue) return propIssue;
  const styleIssue = collectStyleEdit(visualNode, jsxNode, source, styleEdits);
  if (styleIssue) return styleIssue;

  if (TEXT_TYPES.has(visualNode.type)) {
    if (!ts.isJsxElement(jsxNode)) return `The text block “${visualNode.name}” must remain a normal JSX element.`;
    const value = literalText(jsxNode, source);
    if (value === null) return `Only plain text is supported in “${visualNode.name}”; JSX expressions and nested elements stay code-only.`;
    textEdits.set(visualNode.id, value);
    return null;
  }

  const jsxChildren: JsxNode[] = [];
  for (const child of directJsxChildren(jsxNode, source)) {
    const visualChild = allowRouteLinks ? unwrapRouteLink(child, source) : child;
    if (!visualChild) return `A route Link inside “${visualNode.name}” must keep one static visual child; unsupported link markup stays code-only.`;
    jsxChildren.push(visualChild);
  }
  if (ts.isJsxElement(jsxNode) && jsxNode.children.some((child) =>
    !isJsxNode(child) && !isJsxComment(child, source) && !(ts.isJsxText(child) && child.getFullText(source).trim() === ""),
  )) return `Dynamic expressions or raw mixed content inside “${visualNode.name}” stay code-only.`;

  const oldById = new Map(visualNode.children.map((child) => [child.id, child]));
  const matched = new Set<string>();
  const nextChildren: ForgeNode[] = [];
  const additions: { jsx: JsxNode; node: ForgeNode }[] = [];
  for (const childJsx of jsxChildren) {
    const childIdentity = forgeIdentity(childJsx, source);
    if (!childIdentity.ok) return `An element inside “${visualNode.name}” has a duplicate or non-literal data-forge-id.`;
    if (childIdentity.id === null) {
      const converted = staticNodeFromJsx(childJsx, source);
      if (!converted) return `Only literal supported static JSX elements without a supplied data-forge-id can be added inside “${visualNode.name}”; dynamic or unsupported JSX remains code-only.`;
      additions.push({ jsx: childJsx, node: converted });
      nextChildren.push(converted);
      continue;
    }
    const oldChild = oldById.get(childIdentity.id);
    if (!oldChild) return `The id “${childIdentity.id}” is not an existing direct child of “${visualNode.name}”; moves and unknown identities are rejected.`;
    if (matched.has(childIdentity.id)) return `The id “${childIdentity.id}” appears more than once inside “${visualNode.name}”.`;
    matched.add(childIdentity.id);
    const issue = collectVisualEdits(oldChild, childJsx, source, textEdits, propEdits, styleEdits, structureEdits, allowRouteLinks);
    if (issue) return issue;
    nextChildren.push(oldChild);
  }

  const removed = visualNode.children.filter((child) => !matched.has(child.id));
  for (const addition of additions) {
    const newType = staticTypeForJsx(addition.jsx, source);
    if (newType && removed.some((old) => old.type === newType)) {
      return `A new ${newType} and a removed ${newType} inside “${visualNode.name}” cannot be distinguished safely; keep this structural edit code-only.`;
    }
  }
  if (stable(nextChildren.map((child) => child.id)) !== stable(visualNode.children.map((child) => child.id))) {
    structureEdits.set(visualNode.id, nextChildren);
  }
  return null;
}

function collectRouteVisualEdits(
  routeAst: ForgeNode,
  jsxRoot: JsxNode,
  source: ts.SourceFile,
  textEdits: TextEdit,
  propEdits: PropEdit,
  styleEdits: StyleEdit,
  structureEdits: StructureEdit,
): string | null {
  if (!ts.isJsxElement(jsxRoot) || tagNameOf(jsxRoot) !== "main") {
    return "The generated route must retain its single <main> root; changes to the page shell stay code-only.";
  }
  const jsxChildren: JsxNode[] = [];
  for (const child of directJsxChildren(jsxRoot)) {
    const visualChild = unwrapRouteLink(child, source);
    if (!visualChild) return "A generated route Link must retain one static visual child; unsupported route markup stays code-only.";
    jsxChildren.push(visualChild);
  }
  if (jsxChildren.length !== routeAst.children.length) {
    return "Adding, removing, or moving route-root blocks stays code-only so other pages are not changed accidentally.";
  }
  for (let index = 0; index < routeAst.children.length; index++) {
    const visualChild = routeAst.children[index]!;
    const jsxChild = jsxChildren[index]!;
    const identity = forgeIdentity(jsxChild, source);
    if (!identity.ok || identity.id !== visualChild.id) {
      return "Adding, removing, or moving route-root blocks stays code-only so other pages are not changed accidentally.";
    }
    const issue = collectVisualEdits(visualChild, jsxChild, source, textEdits, propEdits, styleEdits, structureEdits, true);
    if (issue) return issue;
  }
  return null;
}

function updateVisualTree(node: ForgeNode, textEdits: TextEdit, propEdits: PropEdit, styleEdits: StyleEdit, structureEdits: StructureEdit): ForgeNode {
  const text = textEdits.get(node.id);
  const props = { ...node.props, ...(propEdits.get(node.id) ?? {}) };
  if (text !== undefined && text !== (node.props.text ?? "")) props.text = text;
  const nextProps = stable(props) === stable(node.props) ? node.props : props;
  const styleChanges = styleEdits.get(node.id);
  let style = node.style;
  if (styleChanges) {
    style = { ...node.style };
    for (const [key, value] of Object.entries(styleChanges)) {
      if (value === null) delete style[key];
      else style[key] = value;
    }
  }
  const sourceChildren = structureEdits.get(node.id) ?? node.children;
  const children = sourceChildren.map((child) => node.children.some((old) => old.id === child.id) ? updateVisualTree(child, textEdits, propEdits, styleEdits, structureEdits) : child);
  if (nextProps === node.props && style === node.style && children.every((child, index) => child === node.children[index])) return node;
  return { ...node, props: nextProps, style, children };
}

function findNode(node: ForgeNode, id: string): ForgeNode | undefined {
  if (node.id === id) return node;
  for (const child of node.children) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return undefined;
}

/**
 * Apply reversible literal text, image/heading properties, and generated style-class edits from
 * static section components or multi-route pages to matching canvas blocks, and sync safely identified child structure.
 * Regenerated source is conservatively compared with each edit, preserving syntax and meaningful JSX text while ignoring comments. Anything outside this subset remains an
 * opaque code override and is never discarded or partially applied.
 */
export function syncCodeEditsToCanvas(
  project: ForgeProject,
  projectOverrides: Record<string, string>,
): CodeCanvasSyncResult {
  const generated = getExportFiles(project);
  const generatedByPath = new Map(generated.map((file) => [file.path, file]));
  const changedPaths = Object.entries(projectOverrides)
    .filter(([path, content]) => generatedByPath.get(path)?.content !== content)
    .map(([path]) => path);

  if (!changedPaths.length) return { ok: true, project, changedNodes: 0, changedPaths: [] };
  const normalized = sanitizeProject(project);
  if (stable(normalized.ast) !== stable(project.ast)) {
    return fail("This project contains values that need normalization first, so its code cannot be mapped safely.");
  }
  if (project.ast.type !== "Page") return fail("Canvas sync requires a standard Page project.");

  const ids = new Set<string>();
  let duplicateIdIssue: string | null = null;
  (function visit(node: ForgeNode) {
    if (ids.has(node.id)) duplicateIdIssue = "This project's blocks do not have unique IDs, so code edits cannot be mapped safely.";
    ids.add(node.id);
    node.children.forEach(visit);
  })(project.ast);
  if (duplicateIdIssue) return fail(duplicateIdIssue);

  const sections = sectionComponents(project);
  const sectionByPath = new Map(sections.map((section) => [`components/${section.name}.tsx`, section]));
  const routeByPath = new Map(projectRouteFiles(project).map((route) => [route.path, route.view]));
  const routeTrees = new Map<string, ForgeNode>();
  for (const path of changedPaths) {
    const section = sectionByPath.get(path);
    const routeView = routeByPath.get(path);
    if (!section && !routeView) return fail("Only supported visual edits in generated section or route files can sync to Design. Other files stay saved as code.");
    const routeTree = routeView ? projectForRoute(project, routeView).ast : null;
    if (routeTree) routeTrees.set(path, routeTree);
    const issue = inspectStaticTree(section?.node ?? routeTree!, new Set(), Boolean(routeView));
    if (issue) return fail(issue);
  }

  const textEdits: TextEdit = new Map();
  const propEdits: PropEdit = new Map();
  const styleEdits: StyleEdit = new Map();
  const structureEdits: StructureEdit = new Map();
  for (const path of changedPaths) {
    const section = sectionByPath.get(path);
    const content = projectOverrides[path];
    if (typeof content !== "string") return fail(`The edited file ${path} is unavailable.`);
    const source = ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const syntaxDiagnostics = (source as ts.SourceFile & { parseDiagnostics: readonly ts.Diagnostic[] }).parseDiagnostics;
    if (syntaxDiagnostics.length) return fail(`Could not parse ${path}. Fix its syntax before syncing.`);
    let treeIssue: string | null;
    if (section) {
      const root = jsxRootFor(source, section.name);
      if (!root) return fail(`Could not identify the generated visual component in ${path}; custom component logic stays code-only.`);
      treeIssue = collectVisualEdits(section.node, root, source, textEdits, propEdits, styleEdits, structureEdits);
    } else {
      const root = jsxRootFor(source, "Page");
      if (!root) return fail(`Could not identify the generated route in ${path}; custom route logic stays code-only.`);
      const routeTree = routeTrees.get(path);
      if (!routeTree) return fail(`Could not match ${path} to a generated project route.`);
      const previousStructure = new Map([...structureEdits].map(([id, children]) => [id, children.map((child) => child.id)]));
      treeIssue = collectRouteVisualEdits(routeTree, root, source, textEdits, propEdits, styleEdits, structureEdits);
      if (!treeIssue && [...structureEdits].some(([id, children]) => stable(previousStructure.get(id) ?? null) !== stable(children.map((child) => child.id)))) {
        treeIssue = "Adding, removing, or moving blocks inside a generated route stays code-only so shared and hidden pages are preserved.";
      }
    }
    if (treeIssue) return fail(treeIssue);
  }

  const nextAst = updateVisualTree(project.ast, textEdits, propEdits, styleEdits, structureEdits);
  const changedIds = new Set<string>();
  for (const [id] of textEdits) if (stable(findNode(project.ast, id)?.props) !== stable(findNode(nextAst, id)?.props)) changedIds.add(id);
  for (const [id] of propEdits) if (stable(findNode(project.ast, id)?.props) !== stable(findNode(nextAst, id)?.props)) changedIds.add(id);
  for (const [id] of styleEdits) if (stable(findNode(project.ast, id)?.style) !== stable(findNode(nextAst, id)?.style)) changedIds.add(id);
  for (const [parentId, children] of structureEdits) {
    const before = findNode(project.ast, parentId)?.children.map((child) => child.id) ?? [];
    if (stable(before) !== stable(children.map((child) => child.id))) changedIds.add(parentId);
  }
  if (!changedIds.size) return fail("No supported text, image/heading property, visual style, or structural changes were found in the edited code.");

  const nextProject = { ...project, ast: nextAst };
  const regenerated = new Map(getExportFiles(nextProject).map((file) => [file.path, file.content]));
  for (const path of changedPaths) {
    const componentName = sectionByPath.get(path)?.name ?? (routeByPath.has(path) ? "Page" : null);
    if (!componentName || !equivalentTypeScript(regenerated.get(path) ?? "", projectOverrides[path]!, path, componentName)) {
      return fail(`The edited file ${path} contains changes beyond the supported visual edits. Keep it as code or restore the generated structure before syncing.`);
    }
  }
  return { ok: true, project: nextProject, changedNodes: changedIds.size, changedPaths };
}

/**
 * Sync each changed generated section independently. A custom file or unsupported section remains
 * an intact code override and never prevents another section's safe visual edits from applying.
 */
export function syncCodeEditsToCanvasByFile(
  project: ForgeProject,
  projectOverrides: Record<string, string>,
): CodeCanvasBatchSyncResult {
  let nextProject = project;
  let changedNodes = 0;
  const syncedPaths: string[] = [];
  const retainedPaths: string[] = [];
  const preservedPaths: string[] = [];
  const reasons: Record<string, string> = {};
  const syncablePaths = new Set([
    ...sectionComponents(project).map((section) => `components/${section.name}.tsx`),
    ...projectRouteFiles(project).map((route) => route.path),
  ]);
  const generatedByPath = new Map(getExportFiles(project).map((file) => [file.path, file]));
  const changedPaths = Object.entries(projectOverrides)
    .filter(([path, content]) => generatedByPath.get(path)?.content !== content)
    .map(([path]) => path);

  for (const path of changedPaths) {
    if (!syncablePaths.has(path)) {
      retainedPaths.push(path);
      reasons[path] = "This file is preserved as editable project code; only generated visual section and route files can sync to Design.";
      continue;
    }
    const content = projectOverrides[path];
    if (typeof content !== "string") {
      retainedPaths.push(path);
      reasons[path] = `The edited file ${path} is unavailable.`;
      continue;
    }
    const result = syncCodeEditsToCanvas(nextProject, { [path]: content });
    if (!result.ok || !result.changedNodes) {
      retainedPaths.push(path);
      reasons[path] = result.ok
        ? `No supported visual changes were found in ${path}; its code remains saved.`
        : result.message;
      continue;
    }
    nextProject = result.project;
    changedNodes += result.changedNodes;
    syncedPaths.push(path);
  }

  /**
   * A synced file is only worth keeping when it still holds something the canvas cannot regenerate - a
   * comment, a custom component, code the generator would never write. The test is the regenerated
   * file for that path: if the updated project produces the same text, the edit was the canvas change
   * itself and keeping the file would preserve a copy of generated code as if it were custom.
   */
  if (syncedPaths.length) {
    const regenerated = new Map(getExportFiles(nextProject).map((file) => [file.path, file.content]));
    for (const path of syncedPaths) {
      if (regenerated.get(path) !== projectOverrides[path]) preservedPaths.push(path);
    }
  }

  return { project: nextProject, changedNodes, syncedPaths, retainedPaths, preservedPaths, reasons };
}
