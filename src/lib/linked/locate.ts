/**
 * Finding JSX elements in a file, with the byte offsets that matter.
 *
 * Every write in this folder is a splice, not a reprint: the AST is used only to know where things are,
 * and the file is edited by replacing one span of the original text. That is what keeps a linked file
 * byte-identical outside the one thing the edit changed - the indentation, the quote style, the comments
 * and the alignment of an attribute list all survive, because nothing ever re-serialises them.
 *
 * The parser is loaded dynamically so a build that never links a folder never pulls it in.
 */

export type Span = { start: number; end: number };

export type JsxAttribute = {
  name: string;
  span: Span;
  valueSpan: Span | null;
  stringValue: string | null;
  objectSpan: Span | null;
};

export type JsxElement = {
  /** Position of this element among the file's elements, in source order: `element:3`. */
  nodePath: string;
  /** Offset just after the tag name, where a new attribute is inserted. */
  nameEnd: number;
  openingSpan: Span;
  selfClosing: boolean;
  tagName: string;
  attributes: JsxAttribute[];
  /** Where the children are, for an element with a closing tag. */
  childrenSpan: Span | null;
  /** True when the children are plain text only, so replacing them loses nothing. */
  textOnly: boolean;
  childrenText: string;
};

type AnyNode = Record<string, any>;

async function babelParser(): Promise<{ parse: (source: string, options: Record<string, unknown>) => AnyNode }> {
  const name = "@babel/parser";
  return (await import(/* @vite-ignore */ name)) as unknown as { parse: (source: string, options: Record<string, unknown>) => AnyNode };
}

export async function magicString(): Promise<new (source: string) => {
  appendLeft: (index: number, content: string) => unknown;
  appendRight: (index: number, content: string) => unknown;
  overwrite: (start: number, end: number, content: string) => unknown;
  remove: (start: number, end: number) => unknown;
  toString: () => string;
}> {
  const name = "magic-string";
  const module = (await import(/* @vite-ignore */ name)) as unknown as { default: never };
  return module.default ?? (module as never);
}

/** Parse one file into an AST. Throws with the parser's own message, which names the line. */
export async function parseFile(source: string, filePath = "file.tsx"): Promise<AnyNode> {
  const parser = await babelParser();
  return parser.parse(source, {
    sourceType: "module",
    allowReturnOutsideFunction: true,
    errorRecovery: false,
    plugins: [
      "jsx",
      "typescript",
      "decorators-legacy",
      "classProperties",
      "objectRestSpread",
      "optionalChaining",
      "nullishCoalescingOperator",
      "topLevelAwait",
    ],
    ...(filePath.endsWith(".ts") || filePath.endsWith(".tsx") ? {} : {}),
  });
}

function textOf(node: AnyNode | null | undefined): string {
  if (!node) return "";
  if (typeof node.value === "string") return node.value;
  return "";
}

/** The attributes of one opening element, with the spans a splice needs. */
function attributesOf(opening: AnyNode, source: string): JsxAttribute[] {
  const attributes: JsxAttribute[] = [];
  for (const attribute of (opening.attributes ?? []) as AnyNode[]) {
    if (attribute.type !== "JSXAttribute") continue;
    const name = String(attribute.name?.name ?? "");
    const value = attribute.value ?? null;
    let valueSpan: Span | null = null;
    let stringValue: string | null = null;
    let objectSpan: Span | null = null;
    if (value) {
      valueSpan = { start: value.start, end: value.end };
      if (value.type === "StringLiteral") stringValue = value.value;
      if (value.type === "JSXExpressionContainer" && value.expression?.type === "ObjectExpression") {
        objectSpan = { start: value.expression.start, end: value.expression.end };
      }
    }
    attributes.push({ name, span: { start: attribute.start, end: attribute.end }, valueSpan, stringValue, objectSpan });
  }
  void source;
  return attributes;
}

/** Every JSX element in the file, in source order, with what an edit needs to know about each. */
export async function elementsIn(source: string, filePath = "file.tsx"): Promise<JsxElement[]> {
  const ast = await parseFile(source, filePath);
  const elements: JsxElement[] = [];
  const seen: AnyNode[] = [];

  const walk = (node: unknown): void => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const child of node) walk(child);
      return;
    }
    const candidate = node as AnyNode;
    if (typeof candidate.type !== "string") return;
    if (seen.includes(candidate)) return;
    seen.push(candidate);

    if (candidate.type === "JSXElement" || candidate.type === "JSXFragment") {
      const opening = candidate.openingElement ?? null;
      if (opening) {
        const tagName = String(opening.name?.name ?? (candidate.type === "JSXFragment" ? "" : "div"));
        const selfClosing = Boolean(opening.selfClosing);
        const closing = candidate.closingElement ?? null;
        const children = (candidate.children ?? []) as AnyNode[];
        const significant = children.filter((child) => !(child.type === "JSXText" && String(child.value ?? "").trim() === ""));
        // Text, or a single expression the canvas is showing the value of. Anything with an element
        // inside it is not editable as text: replacing its children would delete somebody's markup.
        const textOnly = significant.every((child) => child.type === "JSXText" || child.type === "JSXExpressionContainer");
        elements.push({
          nodePath: `element:${elements.length}`,
          nameEnd: opening.name?.end ?? opening.start,
          openingSpan: { start: opening.start, end: opening.end },
          selfClosing,
          tagName,
          attributes: attributesOf(opening, source),
          childrenSpan: closing ? { start: opening.end, end: closing.start } : null,
          textOnly,
          childrenText: significant.filter((child) => child.type === "JSXText").map((child) => textOf(child)).join(""),
        });
      }
    }

    for (const key of Object.keys(candidate)) {
      if (key === "loc" || key === "leadingComments" || key === "trailingComments" || key === "innerComments") continue;
      const value = candidate[key];
      if (value && typeof value === "object") walk(value);
    }
  };

  walk(ast.program ?? ast);
  return elements;
}

/** The id an element already carries, when a file was instrumented before. */
export function idOf(element: JsxElement): string | null {
  const attribute = element.attributes.find((candidate) => candidate.name === "data-sdex-id");
  return attribute?.stringValue ?? null;
}
