import path from "node:path";
import postcss from "postcss";
import ts from "typescript";
import { parse as parseHtml } from "parse5";
import { DEFAULT_THEME } from "@/lib/ast/theme";
import { uid, type ForgeNode } from "@/lib/ast/types";
import { ELEMENTS } from "@/lib/ast/registry";
import { sanitizeNode } from "@/lib/ast/validate";

type SourceFile = { path: string; text: string };
type HtmlNode = {
  nodeName?: string;
  tagName?: string;
  value?: string;
  attrs?: { name: string; value: string }[];
  childNodes?: HtmlNode[];
};
type CssRule = { selector: string; style: Record<string, string> };
type ConversionContext = {
  session: string;
  dir: string;
  entryPath: string;
  availableFiles: Set<string>;
  cssRules: CssRule[];
  cssVariables: Record<string, string>;
  warnings: Set<string>;
  nodes: number;
  componentBodies: Map<string, ts.JsxChild>;
};

const MAX_NODES = 5000;
const MAX_DEPTH = 32;
const MAX_TEXT = 4000;
const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
const IGNORE_TAGS = new Set(["script", "style", "noscript", "template", "head", "meta", "link", "title"]);
const CSS_STYLE_KEYS = new Set([
  "alignItems", "background", "borderBottomWidth", "borderColor", "borderLeftWidth", "borderRadius", "borderRightWidth", "borderStyle", "borderTopWidth", "borderWidth", "bottom", "boxShadow", "color", "cursor", "display", "flex", "flexDirection", "flexWrap", "fontFamily", "fontSize", "fontWeight", "gap", "gridColumns", "height", "justifyContent", "left", "letterSpacing", "lineHeight", "margin", "marginBottom", "marginLeft", "marginRight", "marginTop", "maxWidth", "minHeight", "objectFit", "objectPosition", "opacity", "overflow", "padding", "paddingBottom", "paddingLeft", "paddingRight", "paddingTop", "paddingX", "paddingY", "position", "right", "textAlign", "textTransform", "top", "whiteSpace", "width",
]);
const SPACING: Record<string, number> = { px: 1, 0: 0, 0.5: 2, 1: 4, 1.5: 6, 2: 8, 2.5: 10, 3: 12, 3.5: 14, 4: 16, 5: 20, 6: 24, 7: 28, 8: 32, 9: 36, 10: 40, 11: 44, 12: 48, 14: 56, 16: 64, 20: 80, 24: 96, 28: 112, 32: 128, 36: 144, 40: 160, 48: 192, 56: 224, 64: 256 };
const TEXT_SIZES: Record<string, string> = { xs: "12px", sm: "14px", base: "16px", lg: "18px", xl: "20px", "2xl": "24px", "3xl": "30px", "4xl": "36px", "5xl": "48px", "6xl": "60px", "7xl": "72px", "8xl": "96px", "9xl": "128px" };
const COLORS: Record<string, string> = { white: "#ffffff", black: "#000000", transparent: "transparent", slate: "#64748b", gray: "#6b7280", zinc: "#71717a", neutral: "#737373", stone: "#78716c", red: "#ef4444", orange: "#f97316", amber: "#f59e0b", yellow: "#eab308", lime: "#84cc16", green: "#22c55e", emerald: "#10b981", teal: "#14b8a6", cyan: "#06b6d4", sky: "#0ea5e9", blue: "#3b82f6", indigo: "#6366f1", violet: "#8b5cf6", purple: "#a855f7", fuchsia: "#d946ef", pink: "#ec4899", rose: "#f43f5e" };

function normalizeFilePath(file: string): string {
  return file.replace(/\\/g, "/").replace(/^\.\//, "");
}

/** Read only the likely visual entry files and stylesheets; the import route passes a bounded list. */
export function canvasSourceCandidates(files: string[]): string[] {
  const normalized = files.map(normalizeFilePath);
  const html = normalized.filter((file) => /(^|\/)(index|home)\.html$/i.test(file));
  const preferred = [
    "src/app/page.tsx", "app/page.tsx", "src/pages/index.tsx", "pages/index.tsx",
    "src/App.tsx", "src/App.jsx", "App.tsx", "App.jsx", "src/main.tsx", "src/main.jsx",
    "src/index.tsx", "src/index.jsx", "index.tsx", "index.jsx", "index.html",
  ];
  const code = normalized.filter((file) => /\.(?:tsx?|jsx?)$/i.test(file) && !/(^|\/)(?:test|spec)\.[^.]+$/i.test(file));
  const ranked = [...new Set([...html, ...preferred.filter((file) => normalized.includes(file)), ...code])];
  const selected = ranked.slice(0, 20);
  const css = normalized.filter((file) => /\.css$/i.test(file)).slice(0, 12);
  return [...new Set([...selected, ...css])].slice(0, 30);
}

function cssProperty(property: string): string | null {
  const key = property.replace(/-([a-z])/g, (_match, letter: string) => letter.toUpperCase());
  const aliases: Record<string, string> = { backgroundColor: "background", gridTemplateColumns: "gridColumns", paddingInline: "paddingX", paddingBlock: "paddingY" };
  const mapped = aliases[key] ?? key;
  return CSS_STYLE_KEYS.has(mapped) ? mapped : null;
}

function cleanCssValue(value: string): string {
  return value.replace(/\s*!important\s*$/i, "").trim().slice(0, 400);
}

function addCssText(text: string, rules: CssRule[], vars: Record<string, string>, warnings: Set<string>) {
  if (!text.trim()) return;
  try {
    const root = postcss.parse(text);
    root.walkRules((rule) => {
      if (rule.parent && rule.parent.type === "atrule" && /^(?:keyframes|font-face)$/i.test(rule.parent.name)) return;
      const style: Record<string, string> = {};
      const conditional = rule.parent?.type === "atrule" && /^(?:media|supports|container)$/i.test(rule.parent.name);
      if (conditional) return;
      rule.walkDecls((decl) => {
        if (decl.prop.startsWith("--")) {
          if (/^:root\b|^html\b/.test(rule.selector.trim())) vars[decl.prop] = cleanCssValue(decl.value);
          return;
        }
        const key = cssProperty(decl.prop);
        if (key) style[key] = cleanCssValue(decl.value);
      });
      if (Object.keys(style).length) rules.push({ selector: rule.selector, style });
    });
    root.walkAtRules((rule) => {
      if (/media|supports/i.test(rule.name)) warnings.add("Responsive and conditional CSS was simplified to its base desktop appearance.");
    });
  } catch {
    warnings.add("Some stylesheet rules could not be parsed and were skipped.");
  }
}

function resolveVars(style: Record<string, string>, vars: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, raw] of Object.entries(style)) {
    out[key] = raw.replace(/var\((--[\w-]+)(?:\s*,\s*([^)]*))?\)/g, (_whole, name: string, fallback: string | undefined) => vars[name] ?? fallback?.trim() ?? "");
  }
  return out;
}

function attrMap(attrs: { name: string; value: string }[] | undefined): Record<string, string> {
  return Object.fromEntries((attrs ?? []).map(({ name, value }) => [name.toLowerCase(), value]));
}

function parseInlineStyle(raw: string): Record<string, string> {
  const style: Record<string, string> = {};
  try {
    postcss.parse(`x{${raw}}`).walkDecls((decl) => {
      const key = cssProperty(decl.prop);
      if (key) style[key] = cleanCssValue(decl.value);
    });
  } catch { /* keep the rest of the element */ }
  return style;
}

function colorValue(raw: string): string | undefined {
  if (/^#[\da-f]{3,8}$/i.test(raw) || /^(?:rgb|hsl)a?\([^)]{1,120}\)$/i.test(raw) || /^[a-z]{3,20}$/i.test(raw)) return raw;
  const match = /^(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(\d{2,3})$/.exec(raw);
  if (match) {
    const base = COLORS[match[1]!];
    const level = Number(match[2]);
    if (level <= 300) return base;
    if (level >= 700 && /^#[\da-f]{6}$/i.test(base)) {
      const factor = level >= 900 ? 0.38 : level >= 800 ? 0.56 : 0.75;
      const hex = base.slice(1);
      return `#${[0, 2, 4].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * factor).toString(16).padStart(2, "0")).join("")}`;
    }
    return base;
  }
  return undefined;
}

function twValue(value: string): string {
  return value.replace(/_/g, " ");
}

function utilityStyle(className: string): Record<string, string> {
  const style: Record<string, string> = {};
  const set = (key: string, value: string | undefined) => { if (value !== undefined) style[key] = value; };
  for (const full of className.split(/\s+/).filter(Boolean)) {
    const token = full.split(":").at(-1)!;
    if (full.includes(":")) continue;
    if (token in { flex: 1 }) set("display", "flex");
    if (["block", "inline-block", "flex", "inline-flex", "grid", "hidden"].includes(token)) set("display", token === "hidden" ? "none" : token);
    if (token === "flex-row") set("flexDirection", "row");
    if (token === "flex-col") set("flexDirection", "column");
    if (token === "flex-wrap") set("flexWrap", "wrap");
    if (token === "flex-nowrap") set("flexWrap", "nowrap");
    const align: Record<string, string> = { "items-start": "flex-start", "items-center": "center", "items-end": "flex-end", "items-stretch": "stretch", "items-baseline": "baseline" };
    if (align[token]) set("alignItems", align[token]);
    const justify: Record<string, string> = { "justify-start": "flex-start", "justify-center": "center", "justify-end": "flex-end", "justify-between": "space-between", "justify-around": "space-around", "justify-evenly": "space-evenly" };
    if (justify[token]) set("justifyContent", justify[token]);
    const spacing = /^(p|px|py|pt|pr|pb|pl|m|mx|my|mt|mr|mb|ml|gap|gap-x|gap-y)-(.+)$/.exec(token);
    if (spacing) {
      const amount = spacing[2]!.startsWith("[") ? twValue(spacing[2]!.slice(1, -1)) : SPACING[spacing[2]!] !== undefined ? `${SPACING[spacing[2]!]}px` : undefined;
      const group = spacing[1]!;
      if (amount !== undefined) {
        const map: Record<string, string[]> = { p: ["padding"], px: ["paddingLeft", "paddingRight"], py: ["paddingTop", "paddingBottom"], pt: ["paddingTop"], pr: ["paddingRight"], pb: ["paddingBottom"], pl: ["paddingLeft"], m: ["margin"], mx: ["marginLeft", "marginRight"], my: ["marginTop", "marginBottom"], mt: ["marginTop"], mr: ["marginRight"], mb: ["marginBottom"], ml: ["marginLeft"], gap: ["gap"], "gap-x": ["columnGap"], "gap-y": ["rowGap"] };
        for (const key of map[group] ?? []) if (CSS_STYLE_KEYS.has(key)) set(key, amount);
        if (group === "px") set("paddingX", amount);
        if (group === "py") set("paddingY", amount);
      }
    }
    const dimension = /^(w|h|min-h|max-w)-(.+)$/.exec(token);
    if (dimension) {
      const [, kind, raw] = dimension;
      const arbitrary = raw!.startsWith("[") ? twValue(raw!.slice(1, -1)) : undefined;
      const fraction = /^(\d+)\/(\d+)$/.exec(raw!);
      const value = arbitrary ?? (raw === "full" ? "100%" : raw === "screen" ? "100vh" : fraction ? `${Number(fraction[1]) / Number(fraction[2]) * 100}%` : raw === "auto" ? "auto" : /^\d+$/.test(raw!) && SPACING[raw!] !== undefined ? `${SPACING[raw!]}px` : raw === "7xl" ? "1280px" : raw === "6xl" ? "1152px" : raw === "5xl" ? "1024px" : raw === "4xl" ? "896px" : raw === "3xl" ? "768px" : raw === "2xl" ? "672px" : raw === "xl" ? "576px" : raw === "lg" ? "512px" : raw === "md" ? "448px" : undefined);
      set(kind === "w" ? "width" : kind === "h" ? "height" : kind === "min-h" ? "minHeight" : "maxWidth", value);
    }
    const textToken = /^text-(.+)$/.exec(token)?.[1];
    if (textToken) {
      const arbitrary = textToken.startsWith("[") ? twValue(textToken.slice(1, -1)) : undefined;
      const color = colorValue(textToken);
      set(color ? "color" : "fontSize", color ?? arbitrary ?? TEXT_SIZES[textToken]);
      if (textToken === "left" || textToken === "center" || textToken === "right" || textToken === "justify") set("textAlign", textToken);
    }
    const bgToken = /^bg-(.+)$/.exec(token)?.[1];
    if (bgToken) {
      const arbitrary = bgToken.startsWith("[") ? twValue(bgToken.slice(1, -1)) : undefined;
      set("background", colorValue(bgToken) ?? arbitrary);
    }
    const radius = /^rounded(?:-(none|sm|md|lg|xl|2xl|3xl|full|\[.+\]))?$/.exec(token)?.[1];
    if (token === "rounded") set("borderRadius", "4px");
    else if (radius) set("borderRadius", radius.startsWith("[") ? twValue(radius.slice(1, -1)) : radius === "none" ? "0px" : radius === "full" ? "9999px" : ({ sm: "2px", md: "6px", lg: "8px", xl: "12px", "2xl": "16px", "3xl": "24px" } as Record<string, string>)[radius] ?? "4px");
    if (token === "border") set("borderWidth", "1px");
    const borderColor = /^border-(.+)$/.exec(token)?.[1];
    if (borderColor && colorValue(borderColor)) set("borderColor", colorValue(borderColor));
    if (token === "font-thin") set("fontWeight", "100");
    if (token === "font-light") set("fontWeight", "300");
    if (token === "font-normal") set("fontWeight", "400");
    if (token === "font-medium") set("fontWeight", "500");
    if (token === "font-semibold") set("fontWeight", "600");
    if (token === "font-bold") set("fontWeight", "700");
    if (token === "font-extrabold") set("fontWeight", "800");
    const leading = /^leading-(.+)$/.exec(token)?.[1];
    if (leading) set("lineHeight", SPACING[leading] !== undefined ? `${SPACING[leading]}px` : leading === "tight" ? "1.25" : leading === "snug" ? "1.375" : leading === "normal" ? "1.5" : leading === "relaxed" ? "1.625" : undefined);
    if (token === "text-left" || token === "text-center" || token === "text-right") set("textAlign", token.slice(5));
    if (token === "relative" || token === "absolute" || token === "fixed" || token === "sticky") set("position", token);
    if (token === "overflow-hidden" || token === "overflow-auto" || token === "overflow-visible") set("overflow", token.slice(9));
    if (token === "shadow" || token.startsWith("shadow-")) set("boxShadow", token === "shadow" ? "0 1px 3px rgba(0,0,0,.1)" : "0 10px 15px rgba(0,0,0,.12)");
    if (token === "uppercase") set("textTransform", "uppercase");
    if (token === "lowercase") set("textTransform", "lowercase");
    if (token === "capitalize") set("textTransform", "capitalize");
    if (token === "whitespace-nowrap") set("whiteSpace", "nowrap");
    if (token === "object-cover") set("objectFit", "cover");
    if (token === "object-contain") set("objectFit", "contain");
    if (token === "cursor-pointer") set("cursor", "pointer");
    const arbitraryStyle = /^\[(font-family|color|background-color|width|height):(.+)\]$/.exec(token);
    if (arbitraryStyle) {
      const key = cssProperty(arbitraryStyle[1]!);
      if (key) set(key, twValue(arbitraryStyle[2]!));
    }
  }
  return style;
}

function selectorStyle(tag: string, attrs: Record<string, string>, rules: CssRule[]): Record<string, string> {
  const style: Record<string, string> = {};
  for (const rule of rules) {
    for (const selector of rule.selector.split(",")) {
      const simple = selector.trim().split(/\s+|>|\+|~/).at(-1)?.replace(/:{1,2}[\w-]+(?:\([^)]*\))?/g, "") ?? "";
      if (!simple || /[\[\]]/.test(simple)) continue;
      const tagMatch = /^([a-z][\w-]*)/i.exec(simple)?.[1];
      const classes = [...simple.matchAll(/\.([\w-]+)/g)].map((match) => match[1]);
      const id = /#([\w-]+)/.exec(simple)?.[1];
      if (tagMatch && tagMatch.toLowerCase() !== tag) continue;
      if (id && attrs.id !== id) continue;
      const actualClasses = new Set((attrs.class ?? attrs.classname ?? "").split(/\s+/));
      if (!classes.every((name) => actualClasses.has(name))) continue;
      Object.assign(style, rule.style);
      break;
    }
  }
  return style;
}

function elementStyle(tag: string, attrs: Record<string, string>, context: ConversionContext): Record<string, string> {
  return resolveVars({
    ...utilityStyle(attrs.class ?? attrs.classname ?? ""),
    ...selectorStyle(tag, attrs, context.cssRules),
    ...parseInlineStyle(attrs.style ?? ""),
  }, context.cssVariables);
}

function resolveAsset(raw: string, entryPath: string, context: ConversionContext): string {
  const source = raw.trim();
  if (!source || source.startsWith("data:")) return source.startsWith("data:image/") ? source : "";
  if (/^https:\/\//i.test(source)) {
    context.warnings.add("Remote images are not embedded in the editable canvas; local image files are linked from the imported folder.");
    return "";
  }
  if (/^(?:javascript:|https?:|\/\/)/i.test(source)) return "";
  let clean = source.split(/[?#]/)[0] ?? "";
  try { clean = decodeURIComponent(clean); } catch { /* keep malformed paths unresolved */ }
  clean = clean.replace(/^\/+/, "");
  const parent = path.posix.dirname(entryPath);
  const candidates = [path.posix.normalize(path.posix.join(parent, clean)), clean, path.posix.join("public", clean)];
  const asset = candidates.map(normalizeFilePath).find((candidate) => context.availableFiles.has(candidate) && /\.(?:png|jpe?g|webp|gif)$/i.test(candidate));
  if (!asset) {
    context.warnings.add("Some images were not found in the imported files and appear as editable placeholders.");
    return "";
  }
  const query = new URLSearchParams({ asset: "1", session: context.session, dir: context.dir, file: asset });
  return `/api/v1/import?${query.toString()}`;
}

function node(type: string, name: string, props: Record<string, string>, style: Record<string, string>, children: ForgeNode[] = []): ForgeNode {
  const def = ELEMENTS[type] ?? ELEMENTS.Box!;
  return { id: uid(type.toLowerCase()), type, name: name.slice(0, 120) || def.label, props, style: { ...(def.defaults.style ?? {}), ...style }, children };
}

function textNode(text: string, context: ConversionContext, style: Record<string, string> = {}): ForgeNode | null {
  const normalized = text.replace(/\s+/g, " ").trim().slice(0, MAX_TEXT);
  if (!normalized) return null;
  return node("Text", normalized.slice(0, 38), { text: normalized }, style, []);
}

function textOfHtml(node: HtmlNode): string {
  if (node.nodeName === "#text") return node.value ?? "";
  return (node.childNodes ?? []).map(textOfHtml).join(" ").replace(/\s+/g, " ").trim();
}

function htmlTagType(tag: string): string {
  if (/^h[1-6]$/.test(tag)) return "Heading";
  if (tag === "p" || tag === "span" || tag === "strong" || tag === "em" || tag === "small" || tag === "label" || tag === "blockquote" || tag === "pre") return "Text";
  if (tag === "a" || tag === "button") return "Button";
  if (tag === "img") return "Image";
  if (tag === "input" || tag === "textarea" || tag === "select") return "Input";
  if (tag === "hr") return "Divider";
  if (["header", "nav", "footer", "section", "main", "article", "aside"].includes(tag)) return "Section";
  if (tag === "ul" || tag === "ol") return "Stack";
  if (tag === "li") return "Row";
  return "Box";
}

function convertHtmlElement(element: HtmlNode, context: ConversionContext, depth: number): ForgeNode[] {
  if (!element.tagName || depth > MAX_DEPTH || context.nodes >= MAX_NODES) return [];
  const tag = element.tagName.toLowerCase();
  if (IGNORE_TAGS.has(tag) || tag === "svg" || tag === "iframe" || tag === "video" || tag === "canvas") return [];
  const attrs = attrMap(element.attrs);
  const style = elementStyle(tag, attrs, context);
  const type = htmlTagType(tag);
  const display = style.display;
  if (display === "none" || attrs.hidden !== undefined) return [];

  if (type === "Heading" || type === "Text" || type === "Button") {
    const text = textOfHtml(element);
    if (!text) return [];
    context.nodes++;
    const props: Record<string, string> = { text: text.slice(0, MAX_TEXT) };
    if (type === "Heading") props.level = tag;
    if (type === "Button" && attrs.href) props.href = attrs.href.slice(0, 500);
    const name = attrs["aria-label"] || attrs.title || text.slice(0, 38);
    return [node(type, name, props, style)];
  }
  if (type === "Image") {
    const imageSource = attrs.src ?? attrs["data-src"] ?? "";
    const props = { src: resolveAsset(imageSource, context.entryPath, context), alt: attrs.alt ?? "Image" };
    context.nodes++;
    return [node("Image", props.alt || "Image", props, style)];
  }
  if (type === "Input") {
    context.nodes++;
    return [node("Input", attrs.placeholder || attrs.name || "Input", { placeholder: attrs.placeholder ?? attrs["aria-label"] ?? attrs.name ?? "" }, style)];
  }
  if (type === "Divider") { context.nodes++; return [node("Divider", "Divider", {}, style)]; }

  const children: ForgeNode[] = [];
  for (const child of element.childNodes ?? []) {
    if (child.nodeName === "#text") {
      const text = textNode(child.value ?? "", context);
      if (text) { context.nodes++; children.push(text); }
    } else if (child.tagName) children.push(...convertHtmlElement(child, context, depth + 1));
  }
  if (children.length === 0 && !Object.keys(style).length) return [];
  context.nodes++;
  const name = attrs["aria-label"] || attrs.id || attrs["data-testid"] || tag.replace(/^[a-z]/, (char) => char.toUpperCase());
  return [node(type, name, {}, style, children.slice(0, 200))];
}

function jsxName(node: ts.JsxTagNameExpression): string {
  return node.getText().replace(/^.*\./, "");
}

function staticJsxValue(initializer: ts.JsxAttributeValue | undefined): string | undefined {
  if (!initializer) return "true";
  if (ts.isStringLiteral(initializer)) return initializer.text;
  if (ts.isJsxExpression(initializer) && initializer.expression) {
    const expression = initializer.expression;
    if (ts.isStringLiteralLike(expression) || ts.isNoSubstitutionTemplateLiteral(expression) || ts.isNumericLiteral(expression)) return expression.text;
    if (expression.kind === ts.SyntaxKind.TrueKeyword) return "true";
    if (expression.kind === ts.SyntaxKind.FalseKeyword) return "false";
  }
  return undefined;
}

function jsxAttributes(opening: ts.JsxOpeningLikeElement): Record<string, string> {
  const out: Record<string, string> = {};
  for (const property of opening.attributes.properties) {
    if (!ts.isJsxAttribute(property) || !property.initializer) continue;
    const name = property.name.getText().toLowerCase();
    const value = staticJsxValue(property.initializer);
    if (value !== undefined) out[name] = value;
    else if (name === "style" && ts.isJsxExpression(property.initializer) && property.initializer.expression && ts.isObjectLiteralExpression(property.initializer.expression)) {
      const style: Record<string, string> = {};
      for (const item of property.initializer.expression.properties) {
        if (!ts.isPropertyAssignment(item)) continue;
        const key = item.name.getText().replace(/^['"]|['"]$/g, "");
        const cssKey = cssProperty(key);
        const valueNode = item.initializer;
        const raw = ts.isStringLiteralLike(valueNode) ? valueNode.text : ts.isNumericLiteral(valueNode) ? valueNode.text : undefined;
        if (cssKey && raw !== undefined) style[cssKey] = ts.isNumericLiteral(valueNode) && !["opacity", "fontWeight", "lineHeight", "flex", "gridColumns"].includes(cssKey) ? `${raw}px` : raw;
      }
      out.__styleObject = JSON.stringify(style);
    }
  }
  return out;
}

function jsxStyle(tag: string, attrs: Record<string, string>, context: ConversionContext): Record<string, string> {
  let inlineObject: Record<string, string> = {};
  try { inlineObject = JSON.parse(attrs.__styleObject ?? "{}") as Record<string, string>; } catch { /* dynamic style */ }
  return resolveVars({ ...utilityStyle(attrs.class ?? attrs.classname ?? ""), ...selectorStyle(tag, attrs, context.cssRules), ...parseInlineStyle(attrs.style ?? ""), ...inlineObject }, context.cssVariables);
}

function jsxTextContent(child: ts.JsxChild): string {
  if (ts.isJsxText(child)) return child.getText().replace(/\s+/g, " ");
  if (ts.isJsxExpression(child) && child.expression) {
    const expression = child.expression;
    if (ts.isStringLiteralLike(expression) || ts.isNumericLiteral(expression)) return expression.text;
    if (ts.isNoSubstitutionTemplateLiteral(expression)) return expression.text;
    return "";
  }
  if (ts.isJsxElement(child)) return child.children.map(jsxTextContent).join(" ");
  if (ts.isJsxSelfClosingElement(child)) return "";
  if (ts.isJsxFragment(child)) return child.children.map(jsxTextContent).join(" ");
  return "";
}

function jsxTagType(tag: string): string {
  return htmlTagType(tag.toLowerCase());
}

function convertJsx(child: ts.JsxChild, context: ConversionContext, depth: number, stack = new Set<string>()): ForgeNode[] {
  if (depth > MAX_DEPTH || context.nodes >= MAX_NODES) return [];
  if (ts.isJsxText(child)) {
    const text = textNode(child.getText(), context);
    if (!text) return [];
    context.nodes++;
    return [text];
  }
  if (ts.isJsxExpression(child)) {
    const text = jsxTextContent(child);
    if (text) { const node = textNode(text, context); if (node) { context.nodes++; return [node]; } }
    if (child.expression && !ts.isStringLiteralLike(child.expression) && !ts.isNumericLiteral(child.expression) && !ts.isNoSubstitutionTemplateLiteral(child.expression)) context.warnings.add("Dynamic React expressions were skipped; static text and layout were imported.");
    return [];
  }
  if (ts.isJsxFragment(child)) return child.children.flatMap((item) => convertJsx(item, context, depth + 1, stack));
  if (!ts.isJsxElement(child) && !ts.isJsxSelfClosingElement(child)) return [];
  const opening = ts.isJsxElement(child) ? child.openingElement : child;
  const tag = jsxName(opening.tagName);
  const lower = tag.toLowerCase();
  const attrs = jsxAttributes(opening);
  if (IGNORE_TAGS.has(lower) || ["svg", "iframe", "video", "canvas"].includes(lower)) return [];
  if (/^[A-Z]/.test(tag)) {
    const body = context.componentBodies.get(tag);
    if (body && !stack.has(tag)) {
      const nextStack = new Set(stack); nextStack.add(tag);
      return convertJsx(body, context, depth + 1, nextStack);
    }
    context.warnings.add(`React component <${tag}> was simplified because its implementation was not available as static JSX.`);
  }
  const style = jsxStyle(lower, attrs, context);
  if (style.display === "none" || attrs.hidden === "true") return [];
  const type = jsxTagType(lower);
  const children = ts.isJsxElement(child) ? child.children : [];
  if (type === "Heading" || type === "Text" || type === "Button") {
    const text = children.map(jsxTextContent).join(" ").replace(/\s+/g, " ").trim().slice(0, MAX_TEXT);
    if (!text) return [];
    context.nodes++;
    const props: Record<string, string> = { text };
    if (type === "Heading") props.level = lower;
    if (type === "Button" && attrs.href) props.href = attrs.href.slice(0, 500);
    return [node(type, attrs["aria-label"] || attrs.title || text.slice(0, 38), props, style)];
  }
  if (type === "Image") {
    context.nodes++;
    const src = resolveAsset(attrs.src ?? attrs["data-src"] ?? "", context.entryPath, context);
    const props = { src, alt: attrs.alt ?? "Image" };
    return [node("Image", props.alt || "Image", props, style)];
  }
  if (type === "Input") {
    context.nodes++;
    return [node("Input", attrs.placeholder || attrs.name || "Input", { placeholder: attrs.placeholder ?? attrs["aria-label"] ?? attrs.name ?? "" }, style)];
  }
  if (type === "Divider") { context.nodes++; return [node("Divider", "Divider", {}, style)]; }
  const kids = children.flatMap((item) => convertJsx(item, context, depth + 1, stack));
  if (!kids.length && !Object.keys(style).length) return [];
  context.nodes++;
  const name = attrs["aria-label"] || attrs.id || attrs["data-testid"] || lower.replace(/^[a-z]/, (char) => char.toUpperCase());
  return [node(type, name, {}, style, kids.slice(0, 200))];
}

function returnedJsx(fn: ts.Node): ts.JsxChild | null {
  const candidates: ts.JsxChild[] = [];
  const visit = (node: ts.Node) => {
    if (node !== fn && (ts.isFunctionLike(node) || ts.isClassLike(node))) return;
    if (ts.isReturnStatement(node) && node.expression) {
      const find = (candidate: ts.Node) => {
        if (ts.isJsxElement(candidate) || ts.isJsxFragment(candidate) || ts.isJsxSelfClosingElement(candidate)) candidates.push(candidate as ts.JsxChild);
        else candidate.forEachChild(find);
      };
      find(node.expression);
      return;
    }
    node.forEachChild(visit);
  };
  if (ts.isArrowFunction(fn) && !ts.isBlock(fn.body) && (ts.isJsxElement(fn.body) || ts.isJsxFragment(fn.body) || ts.isJsxSelfClosingElement(fn.body))) return fn.body;
  visit(fn);
  return candidates.sort((a, b) => b.getFullText().length - a.getFullText().length)[0] ?? null;
}

function collectComponents(files: SourceFile[], context: ConversionContext): Map<string, ts.JsxChild> {
  for (const file of files) {
    if (!/\.(?:tsx?|jsx?)$/i.test(file.path)) continue;
    const source = ts.createSourceFile(file.path, file.text, ts.ScriptTarget.Latest, true, /\.tsx?$/i.test(file.path) ? ts.ScriptKind.TSX : ts.ScriptKind.JSX);
    const inspect = (node: ts.Node) => {
      if (ts.isFunctionDeclaration(node) && node.name) {
        const body = returnedJsx(node);
        if (body) context.componentBodies.set(node.name.text, body);
      }
      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer && (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))) {
        const body = returnedJsx(node.initializer);
        if (body) context.componentBodies.set(node.name.text, body);
      }
      node.forEachChild(inspect);
    };
    inspect(source);
  }
  return context.componentBodies;
}

function findEntryJsx(source: string, filePath: string): ts.JsxChild | null {
  const sourceFile = ts.createSourceFile(filePath, source, ts.ScriptTarget.Latest, true, /\.tsx?$/i.test(filePath) ? ts.ScriptKind.TSX : ts.ScriptKind.JSX);
  const exported = new Set<string>();
  const visitExports = (node: ts.Node) => {
    if (ts.isExportAssignment(node) && (ts.isIdentifier(node.expression) || ts.isCallExpression(node.expression))) exported.add(node.expression.getText().replace(/\(.*$/, ""));
    if (ts.isFunctionDeclaration(node) && node.name && node.modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)) exported.add(node.name.text);
    node.forEachChild(visitExports);
  };
  visitExports(sourceFile);
  const candidates: { name: string; body: ts.JsxChild }[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isFunctionDeclaration(node) && node.name) {
      const body = returnedJsx(node);
      if (body) candidates.push({ name: node.name.text, body });
    }
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer && (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))) {
      const body = returnedJsx(node.initializer);
      if (body) candidates.push({ name: node.name.text, body });
    }
    node.forEachChild(visit);
  };
  visit(sourceFile);
  candidates.sort((a, b) => {
    const exportedDiff = Number(exported.has(b.name)) - Number(exported.has(a.name));
    return exportedDiff || b.body.getFullText().length - a.body.getFullText().length;
  });
  if (candidates[0]) return candidates[0].body;
  const roots: ts.JsxChild[] = [];
  const walk = (node: ts.Node) => {
    if (ts.isJsxElement(node) || ts.isJsxFragment(node) || ts.isJsxSelfClosingElement(node)) {
      if (!node.parent || !(ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))) roots.push(node as ts.JsxChild);
    }
    node.forEachChild(walk);
  };
  walk(sourceFile);
  return roots.sort((a, b) => b.getFullText().length - a.getFullText().length)[0] ?? null;
}

function htmlBody(document: HtmlNode): HtmlNode | null {
  const walk = (node: HtmlNode): HtmlNode | null => {
    if (node.tagName?.toLowerCase() === "body") return node;
    for (const child of node.childNodes ?? []) { const found = walk(child); if (found) return found; }
    return null;
  };
  return walk(document);
}

function collectEmbeddedStyles(node: HtmlNode, out: string[]) {
  if (node.tagName?.toLowerCase() === "style") out.push((node.childNodes ?? []).map((child) => child.value ?? "").join(""));
  for (const child of node.childNodes ?? []) collectEmbeddedStyles(child, out);
}

function pageStyle(context: ConversionContext, bodyAttrs: Record<string, string> = {}): Record<string, string> {
  const style = elementStyle("body", bodyAttrs, context);
  return { width: "100%", minHeight: "100%", display: "flex", flexDirection: "column", background: style.background ?? DEFAULT_THEME.canvas, color: style.color ?? DEFAULT_THEME.text, fontFamily: style.fontFamily ?? DEFAULT_THEME.font, ...style };
}

export type CanvasImportResult = { ok: true; ast: ForgeNode; entryPath: string; nodes: number; warnings: string[] } | { ok: false; message: string };

/** Convert the static visual portion of a project entry file into the editor's native, movable blocks. */
export function convertImportedProject(name: string, files: SourceFile[], options: { session: string; dir: string; availableFiles: string[] }): CanvasImportResult {
  const codeFiles = files.filter((file) => /\.(?:tsx?|jsx?)$/i.test(file.path));
  const preferredEntry = codeFiles.find((file) => /^(?:src\/app\/page|app\/page|src\/pages\/index|pages\/index|src\/App|src\/main|src\/index|App|index|main)\.(?:tsx|jsx|ts|js)$/i.test(normalizeFilePath(file.path)));
  const entry = preferredEntry ?? codeFiles[0] ?? files.find((file) => /\.html$/i.test(file.path));
  if (!entry) return { ok: false, message: "This project does not include a readable HTML or React entry file." };
  const rules: CssRule[] = [];
  const vars: Record<string, string> = {};
  const warnings = new Set<string>();
  for (const file of files) if (/\.css$/i.test(file.path)) addCssText(file.text, rules, vars, warnings);
  const context: ConversionContext = { session: options.session, dir: options.dir, entryPath: entry.path, availableFiles: new Set(options.availableFiles.map(normalizeFilePath)), cssRules: rules, cssVariables: vars, warnings, nodes: 0, componentBodies: new Map() };
  collectComponents(files, context);
  const id = uid("page");
  let children: ForgeNode[] = [];
  let rootStyle = pageStyle(context);
  if (/\.html$/i.test(entry.path)) {
    const document = parseHtml(entry.text) as unknown as HtmlNode;
    const embedded: string[] = [];
    collectEmbeddedStyles(document, embedded);
    for (const css of embedded) addCssText(css, rules, vars, warnings);
    const body = htmlBody(document) ?? document;
    const attrs = attrMap(body.attrs);
    rootStyle = pageStyle(context, attrs);
    children = (body.childNodes ?? []).flatMap((child) => {
      if (child.nodeName === "#text") {
        const text = textNode(child.value ?? "", context);
        if (!text) return [];
        context.nodes++;
        return [text];
      }
      return child.tagName ? convertHtmlElement(child, context, 1) : [];
    });
  } else {
    const jsx = findEntryJsx(entry.text, entry.path);
    if (!jsx) return { ok: false, message: `Could not find static JSX in ${entry.path}. The file may build its page dynamically.` };
    children = convertJsx(jsx, context, 1);
  }
  if (!children.length) return { ok: false, message: "The entry file did not contain static page content that can be turned into editable blocks." };
  if (context.nodes >= MAX_NODES) warnings.add(`The canvas import was capped at ${MAX_NODES} blocks to keep the editor responsive.`);
  if (children.length > 200) children = children.slice(0, 200);
  if (!context.nodes) return { ok: false, message: "No visible page elements could be converted." };
  const ast: ForgeNode = { id, type: "Page", name: name.slice(0, 80) || "Imported project", props: { view0: "Home" }, style: rootStyle, children };
  const cleaned = sanitizeNode(ast);
  if (!cleaned) return { ok: false, message: "The converted page could not be prepared for the editor." };
  return { ok: true, ast: cleaned, entryPath: entry.path, nodes: context.nodes + 1, warnings: [...warnings] };
}
