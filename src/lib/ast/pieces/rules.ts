import { countNodes } from "../ops";
import { ICON_MAP } from "../icons";
import type { ForgeNode } from "../types";

/**
 * The rules that cut pieces out of a document.
 *
 * They run in two places and must stay the same in both: the build script that fills the shipped
 * library from the template catalogue, and the panel, which cuts parts out of the user's own
 * projects in the browser. A piece is always a real sub-tree of the document it came from, matched
 * by name and, for the kinds whose real pieces are not named after themselves, by structure.
 */
export type Candidate = { node: ForgeNode; from: string; brand: string; trail: string; nodes: number };

export type KindRule = {
  id: string;
  name: string;
  blurb: string;
  cap: number;
  names?: RegExp;
  reject?: RegExp;
  min?: number;
  max?: number;
  /** Extra structural test for kinds whose real pieces are not named after themselves. */
  structural?: (node: ForgeNode, trail: string) => boolean;
};

const has = (node: ForgeNode, types: string[]) => {
  const seen = new Set<string>();
  const walk = (n: ForgeNode) => { seen.add(n.type); n.children.forEach(walk); };
  walk(node);
  return types.every((t) => seen.has(t));
};

const countOf = (node: ForgeNode, types: string[]) => {
  let n = 0;
  const walk = (x: ForgeNode) => { if (types.includes(x.type)) n += 1; x.children.forEach(walk); };
  walk(node);
  return n;
};

export const KIND_RULES: KindRule[] = [
  { id: "chat", name: "Chat shells", blurb: "Whole conversations lifted from the chat templates: header, thread and composer.", cap: 100000,
    names: /^(conversation|thread|chat|chat shell|chat panel|chat body)$/, reject: /header|input|composer|empty|bubble|icon|row/, min: 10 },
  { id: "composer", name: "Chat composers", blurb: "The message box, with its attachments, model chip and send button.", cap: 100000,
    names: /^(composer|composer wrap|composer bar|chat input|message input|reply box|prompt box|ask box)$/, min: 3, max: 30 },
  { id: "settings", name: "Settings panels", blurb: "Settings screens and dialogs from the tools that ship one.", cap: 100000,
    names: /^(settings|preferences|settings panel|settings view|settings screen|settings modal|run settings)$/, reject: /row|icon|link|item/, min: 5 },
  { id: "sidebar", name: "Sidebar panels", blurb: "Full side rails with their wordmark, groups and account menu.", cap: 100000,
    names: /^(sidebar|side panel|icon rail|rail|left panel|nav rail)$/, min: 8 },
  { id: "sidebar-items", name: "Sidebar items", blurb: "One row of a side rail: icon, label and its trailing slot.", cap: 100000,
    names: /^(new chat|chats|projects|artifacts|code|design|recents|home|search|library|history|inbox|tasks|files|notes|dashboard)$/, min: 2, max: 8,
    structural: (node, trail) => /sidebar|rail|nav/i.test(trail) && has(node, ["Icon"]) },
  { id: "headers", name: "Headers", blurb: "Page, app and chat headers with their actions.", cap: 100000,
    names: /^(top navigation|navbar|nav bar|app header|page header|header|top bar|app bar|chat header|site header)$/, reject: /table|column|hero|section/, min: 3 },
  { id: "toolbars", name: "Toolbars and action rows", blurb: "Rows of tools, chips and actions from the editor-style templates.", cap: 100000,
    reject: /header|nav|footer|sidebar|menu|breadcrumb|top bar/, min: 4, max: 20,
    structural: (node) => countOf(node, ["Icon"]) >= 3 && (node.type === "Row" || node.type === "Stack") },
  { id: "nav", name: "Navigation", blurb: "Nav bars, link rows, menus and breadcrumbs.", cap: 100000,
    names: /^(navigation|nav links|links|main menu|menu|breadcrumb|footer nav|footer links|footer columns)$/, reject: /account|settings|user/, min: 3 },
  { id: "footers", name: "Footers", blurb: "Footers from the marketing templates, with their link columns.", cap: 100000,
    names: /^footer$/, min: 4 },
  { id: "forms", name: "Forms", blurb: "Checkout, contact and sign-up forms, fields and all.", cap: 100000,
    reject: /login|sign ?in|sign ?up|auth|locked|builder|header|footer|nav|search/, min: 6, max: 45,
    structural: (node) => countOf(node, ["Input"]) >= 2 && node.children.filter((c) => countOf(c, ["Input"]) >= 1).length >= 2 },
  { id: "fields", name: "Fields", blurb: "One labelled field, exactly as the source template draws it.", cap: 100000,
    names: /^(full name|email address|password|phone number|street address|postal code|message|subject|name|email|company)$/, min: 2, max: 5,
    structural: (node) => has(node, ["Input"]) },
  { id: "tables", name: "Tables and lists", blurb: "Data tables and row lists with their headers and statuses.", cap: 100000,
    names: /^(table|data table|rows|order lines|cart lines|transactions|invoices|sessions table|keys table|list)$/, min: 4 },
  { id: "cards", name: "Cards", blurb: "Cards and tiles from every corner of the catalogue.", cap: 100000,
    names: /(card|tile)$/, reject: /stat|pricing|plan|sign-?up|locked/, min: 4 },
  { id: "pricing", name: "Pricing", blurb: "Plan tables and pricing sections, prices and toggles intact.", cap: 100000,
    names: /^(plans|pricing|pricing view|pricing screen|pricing table|plan cards|tiers|pricing cards)$/, min: 5 },
  { id: "empty", name: "Empty states", blurb: "The empty screens real products show before there is anything to see.", cap: 100000,
    names: /^(empty|empty state|nothing.*|your (cart|bag) is empty.*|no (projects?|results?|items?|sessions?|notifications?|messages?|files?|products?|data|orders?|matches?|activity|chats?|posts?|comments?)( yet)?.*)$/, min: 3, max: 16 },
  { id: "onboarding", name: "Onboarding", blurb: "Welcome steps, checklists and first-run panels.", cap: 100000,
    names: /^(welcome|onboarding|get started|getting started|setup|steps?|tour|checklist|first run|getting set up|quick start)$/, min: 3 },
  { id: "notifications", name: "Notifications", blurb: "Banners, alerts and toasts as the templates draw them.", cap: 100000,
    names: /(toast|notification|banner|alert|announcement|snackbar|notice)$/, reject: /browser/, min: 2, max: 20 },
  { id: "modals", name: "Modals and drawers", blurb: "Dialogs, sheets and bottom bars that sit over a screen.", cap: 100000,
    names: /^(modal|dialog|drawer|sheet|popover|overlay|cart bar|bottom bar|settings modal|lightbox)$/, min: 2, max: 50 },
  { id: "tabs", name: "Tabs", blurb: "Tab bars and segmented controls.", cap: 100000,
    names: /^(tabs?|category tabs|department tabs|segmented|segmented control)$/, min: 2, max: 18 },
  { id: "filters", name: "Filters", blurb: "Filter bars and facet panels from search and listing screens.", cap: 100000,
    names: /^(filters|filter bar|filter panel|facets|sort|refine)$/, min: 2, max: 24 },
  { id: "dashboards", name: "Dashboards and stats", blurb: "Stat rows, KPI cards and dashboard panels.", cap: 100000,
    names: /^(dashboard|overview|kpi|stats|metrics|analytics|stat cards|chart|charts|sparkline)$/, min: 3 },
  { id: "media", name: "Media and galleries", blurb: "Image grids, carousels and galleries.", cap: 100000,
    names: /^(gallery|photos|images|media|carousel|thumbnails|image grid|hero image|art)$/, min: 3, structural: (node) => has(node, ["Image"]) },
  { id: "comments", name: "Comments and activity", blurb: "Comment rows, review cards and activity feeds.", cap: 100000,
    names: /^(comments?|reviews?|activity|feed|notes|timeline|history|replies|thread messages|messages)$/, min: 2, max: 40 },
  { id: "search", name: "Search", blurb: "Search fields, suggestion lists and command menus.", cap: 100000,
    names: /^(search|search bar|search box|command|omnibar|suggestions|command menu)$/, min: 2, max: 24 },
  { id: "profile", name: "Profile and account", blurb: "Account menus, profile cards and avatar blocks.", cap: 100000,
    names: /^(profile|account|avatar|user menu|account menu|profile card)$/, min: 2 },
  { id: "auth", name: "Sign-in screens", blurb: "Login and sign-up screens from the AI tools and the brands.", cap: 100000,
    names: /^(login view|login screen|sign in view|signin view|signup view|sign up view|auth card|login card|login form|sign-?in form|auth screen)$/, min: 4 },
];

/**
 * Shape-and-style fingerprint: ids and text dropped, structure and the styling a person would see
 * kept. Two templates that lay a card out the same way in the same colours are one design; the same
 * card in a different palette or with different proportions is a second one.
 */
export function fingerprint(node: ForgeNode): string {
  const style = node.style ?? {};
  const look = [style.background, style.borderColor, style.borderRadius, style.fontSize, style.padding, style.width]
    .map((value) => String(value ?? "").slice(0, 14))
    .join("|");
  return `${node.type}:${node.name.replace(/\d+/g, "#").toLowerCase().slice(0, 24)}:${look}(${node.children.map(fingerprint).join(",")})`;
}

/** Templates ship locked states ("LOCKED Sign-in form") whose text is placeholder copy; those are not designs. */
const lockedInside = (node: ForgeNode): boolean => {
  let found = false;
  const walk = (n: ForgeNode) => { if (found) return; if (/locked/i.test(n.name)) { found = true; return; } n.children.forEach(walk); };
  walk(node);
  return found;
};

/** A piece has to show something: text, a field, an icon or an image. Empty shells are not pieces. */
const visible = (node: ForgeNode): boolean => {
  let ok = false;
  const walk = (n: ForgeNode) => {
    if (ok) return;
    if ((n.type === "Text" || n.type === "Heading") && String(n.props.text ?? "").trim()) ok = true;
    if (n.type === "Input" || n.type === "Image" || n.type === "Icon" || n.type === "Button") ok = true;
    n.children.forEach(walk);
  };
  walk(node);
  return ok;
};

/** Template icons this app has no drawing for, mapped to the nearest one it does. Nothing else changes. */
const ICON_ALIASES: Record<string, string> = { book: "file", "book-open": "file", notebook: "file", doc: "file", docs: "file", external: "link", "external-link": "link", trash: "trash-2" };

export function fixIcons(node: ForgeNode, known: Set<string>): ForgeNode {
  const next = node.type === "Icon" && node.props.name && !known.has(node.props.name)
    ? { ...node, props: { ...node.props, name: ICON_ALIASES[node.props.name] ?? "file" } }
    : node;
  return { ...next, children: next.children.map((child) => fixIcons(child, known)) };
}

/**
 * A piece lifted out of its screen loses the screen's coordinates: a dialog that was absolutely
 * placed at top 120 right 60 becomes a block in its own right, so it renders where it lands.
 */
export function unplace(node: ForgeNode): ForgeNode {
  const style: Record<string, string> = { ...node.style };
  const wasAbsolute = style.position === "absolute" || style.position === "fixed";
  for (const key of ["position", "top", "right", "bottom", "left", "inset", "zIndex", "marginLeft", "marginRight", "marginTop", "marginBottom"]) delete style[key];
  if (wasAbsolute) style.position = "relative";
  return { ...node, style };
}

/** Fresh ids per piece, so two pieces never collide and insert still re-ids. */
export function reid(node: ForgeNode, prefix: string): ForgeNode {
  let n = 0;
  const walk = (x: ForgeNode): ForgeNode => ({ ...x, id: `${prefix}_${(n += 1).toString(36)}`, children: x.children.map(walk) });
  return walk(node);
}

/** Everything a document can give, per kind, deduped by design. */
export function candidatesFrom(root: ForgeNode, from: string, brand = from, depthLimit = 5): Map<string, Candidate[]> {
  const out = new Map<string, Candidate[]>(KIND_RULES.map((rule) => [rule.id, []]));
  const prints = new Set<string>();
  const walk = (node: ForgeNode, depth: number, trail: string) => {
    if (depth > 0 && depth <= depthLimit) {
      const name = node.name.toLowerCase();
      const nodes = countNodes(node);
      if (!node.props.view && !/locked/.test(name) && !lockedInside(node)) {
        for (const rule of KIND_RULES) {
          if (rule.names && !rule.names.test(name)) continue;
          if (rule.reject?.test(name)) continue;
          if (rule.min && nodes < rule.min) continue;
          if (rule.max && nodes > rule.max) continue;
          if (rule.structural && !rule.structural(node, trail)) continue;
          if (!visible(node)) continue;
          const print = fingerprint(node);
          if (prints.has(`${rule.id}|${print}`)) continue;
          prints.add(`${rule.id}|${print}`);
          out.get(rule.id)!.push({ node, from, brand, trail: trail || node.name, nodes });
        }
      }
    }
    if (depth >= depthLimit) return;
    node.children.forEach((child) => walk(child, depth + 1, trail ? `${trail} / ${child.name}` : child.name));
  };
  walk(root, 0, "");
  return out;
}

/** The kinds that a document actually feeds, in library order, with a cap per kind. */
export function extractFrom(root: ForgeNode, from: string, brand = from, cap = 8): { rule: KindRule; pieces: Candidate[] }[] {
  const candidates = candidatesFrom(root, from, brand);
  return KIND_RULES.map((rule) => {
    const pieces = (candidates.get(rule.id) ?? [])
      .slice()
      .sort((a, b) => b.nodes - a.nodes)
      .filter((piece, index, list) => list.findIndex((other) => other.trail === piece.trail) === index)
      .slice(0, Math.min(cap, rule.cap));
    return { rule, pieces };
  }).filter((entry) => entry.pieces.length > 0);
}
