/**
 * Hybrid Agent Vision layer: low-token scoped ARIA snapshots with hash caching
 * plus an explicit contract for on-demand visual screenshots (`capturePage`).
 *
 * Sending a compact YAML-like accessibility tree instead of full DOM HTML
 * typically cuts per-step input tokens ~10x while yielding stable role-based locators.
 */

export interface AriaNodeSummary {
  readonly role: string;
  readonly name: string;
  readonly nodeId?: string;
  readonly interactive: boolean;
  readonly disabled?: boolean;
  readonly expanded?: boolean;
  readonly children: readonly AriaNodeSummary[];
}

export interface AriaSnapshotOptions {
  /** Maximum tree depth to serialize (prevents runaway token usage). */
  maxDepth?: number;
  /** Maximum direct children retained per container before truncating. */
  maxChildren?: number;
  /** Maximum total serialized nodes across the entire snapshot. */
  maxNodes?: number;
  /** Maximum character length kept for a single accessible label/text. */
  maxLabelLength?: number;
}

export interface VisionScreenshot {
  readonly mimeType: "image/png" | "image/jpeg" | "image/webp";
  readonly base64: string;
  readonly width: number;
  readonly height: number;
  readonly reason: string;
}

export interface VisionObservation {
  readonly scopeLabel: string;
  readonly ariaYaml: string;
  readonly hash: string;
  readonly nodeCount: number;
  readonly truncated: boolean;
  readonly timestamp: number;
  /** Optional visual capture requested only when layout/color/overlap inspection is needed. */
  readonly screenshot?: VisionScreenshot;
}

const INTERACTIVE_TAGS = new Set(["a", "button", "input", "select", "textarea", "summary"]);
const INTERACTIVE_ROLES = new Set([
  "button",
  "link",
  "textbox",
  "checkbox",
  "radio",
  "switch",
  "tab",
  "menuitem",
  "option",
  "combobox",
  "slider",
]);

function inferRole(el: Element): string {
  const explicit = el.getAttribute("role");
  if (explicit) return explicit.trim().toLowerCase();

  const tag = el.tagName.toLowerCase();
  switch (tag) {
    case "a":
      return el.hasAttribute("href") ? "link" : "generic";
    case "button":
      return "button";
    case "input": {
      const type = (el.getAttribute("type") ?? "text").toLowerCase();
      if (type === "checkbox") return "checkbox";
      if (type === "radio") return "radio";
      if (type === "button" || type === "submit" || type === "reset") return "button";
      return "textbox";
    }
    case "textarea":
      return "textbox";
    case "select":
      return "combobox";
    case "img":
      return "img";
    case "nav":
      return "navigation";
    case "main":
      return "main";
    case "header":
      return "banner";
    case "footer":
      return "contentinfo";
    case "section":
      return "region";
    case "article":
      return "article";
    case "h1":
    case "h2":
    case "h3":
    case "h4":
    case "h5":
    case "h6":
      return "heading";
    case "ul":
    case "ol":
      return "list";
    case "li":
      return "listitem";
    default:
      return "generic";
  }
}

function getAccessibleName(el: Element, maxLen: number): string {
  const ariaLabel = el.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel.slice(0, maxLen);

  const alt = el.getAttribute("alt")?.trim();
  if (alt) return alt.slice(0, maxLen);

  const placeholder = el.getAttribute("placeholder")?.trim();
  if (placeholder) return placeholder.slice(0, maxLen);

  const title = el.getAttribute("title")?.trim();
  if (title) return title.slice(0, maxLen);

  // Leaf/short text content only to avoid duplicating entire nested subtrees.
  if (el.children.length === 0) {
    const raw = (el.textContent ?? "").replace(/\s+/g, " ").trim();
    return raw.slice(0, maxLen);
  }

  return "";
}

function isHidden(el: Element): boolean {
  if (el.getAttribute("aria-hidden") === "true") return true;
  if (el.hasAttribute("hidden")) return true;
  const tag = el.tagName.toLowerCase();
  if (tag === "script" || tag === "style" || tag === "noscript" || tag === "meta" || tag === "link") {
    return true;
  }
  return false;
}

/**
 * Deterministic 32-bit FNV-1a hash used to skip redundant LLM calls when the
 * scoped canvas accessibility tree has not changed since the previous step.
 */
export function hashAriaSnapshot(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function serializeYaml(nodes: readonly AriaNodeSummary[], indent = 0): string {
  const pad = "  ".repeat(indent);
  const lines: string[] = [];

  for (const node of nodes) {
    const parts: string[] = [`- ${node.role}`];
    if (node.name) {
      parts.push(JSON.stringify(node.name));
    }
    const attrs: string[] = [];
    if (node.nodeId) attrs.push(`id=${node.nodeId}`);
    if (node.disabled) attrs.push("disabled");
    if (node.expanded !== undefined) attrs.push(`expanded=${String(node.expanded)}`);
    if (attrs.length > 0) {
      parts.push(`[${attrs.join(" ")}]`);
    }
    lines.push(`${pad}${parts.join(" ")}`);
    if (node.children.length > 0) {
      lines.push(serializeYaml(node.children, indent + 1));
    }
  }

  return lines.join("\n");
}

/**
 * Captures a compact, pruned ARIA snapshot for a specific canvas region or project root.
 */
export function captureAriaSnapshot(
  root: Element,
  scopeLabel = "active-canvas",
  options: AriaSnapshotOptions = {},
): VisionObservation {
  const maxDepth = options.maxDepth ?? 6;
  const maxChildren = options.maxChildren ?? 40;
  const maxNodes = options.maxNodes ?? 250;
  const maxLabelLength = options.maxLabelLength ?? 80;

  let nodeCount = 0;
  let truncated = false;

  function visit(el: Element, depth: number): AriaNodeSummary[] {
    if (depth > maxDepth || isHidden(el)) return [];
    if (nodeCount >= maxNodes) {
      truncated = true;
      return [];
    }

    const role = inferRole(el);
    const name = getAccessibleName(el, maxLabelLength);
    const nodeId =
      el.getAttribute("data-node-id") ??
      el.getAttribute("data-testid") ??
      undefined;
    const tag = el.tagName.toLowerCase();
    const interactive = INTERACTIVE_TAGS.has(tag) || INTERACTIVE_ROLES.has(role);
    const disabled = el.hasAttribute("disabled") || el.getAttribute("aria-disabled") === "true";
    const expandedAttr = el.getAttribute("aria-expanded");
    const expanded = expandedAttr === "true" ? true : expandedAttr === "false" ? false : undefined;

    const childNodes: AriaNodeSummary[] = [];
    const totalChildren = el.children.length;
    const limit = Math.min(totalChildren, maxChildren);
    if (totalChildren > maxChildren) {
      truncated = true;
    }

    for (let i = 0; i < limit; i++) {
      if (nodeCount >= maxNodes) {
        truncated = true;
        break;
      }
      childNodes.push(...visit(el.children[i], depth + 1));
    }

    // Drop pure structural wrappers that carry no role, name, id, or kept children.
    if (role === "generic" && !name && !nodeId && !interactive) {
      return childNodes;
    }

    nodeCount += 1;
    return [
      {
        role,
        name,
        nodeId,
        interactive,
        disabled: disabled || undefined,
        expanded,
        children: childNodes,
      },
    ];
  }

  const tree = visit(root, 0);
  const ariaYaml = serializeYaml(tree);
  return {
    scopeLabel,
    ariaYaml,
    hash: hashAriaSnapshot(ariaYaml),
    nodeCount,
    truncated,
    timestamp: Date.now(),
  };
}

/**
 * Helper for the agent loop to determine whether a fresh model turn is actually needed.
 */
export function hasSnapshotChanged(
  previousHash: string | null | undefined,
  next: VisionObservation,
): boolean {
  return !previousHash || previousHash !== next.hash;
}
