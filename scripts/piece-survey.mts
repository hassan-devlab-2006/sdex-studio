/**
 * Survey the real template catalogue for sub-trees that can become library pieces.
 * Prints, per kind, how many DISTINCT real pieces the corpus holds (fingerprinted, so the
 * hundred near-identical brand clones of one design count once) and how many templates
 * contribute. This sizes the library from the corpus, not from an author's head.
 */
import { TEMPLATE_CATALOG } from "../src/lib/ast/templates/catalog";
import { buildCatalogTemplate } from "../src/lib/ast/templates/loaders";
import { countNodes } from "../src/lib/ast/ops";
import type { ForgeNode } from "../src/lib/ast/types";

type Rule = { kind: string; match: RegExp; reject?: RegExp; min?: number; max?: number; needs?: string[]; cap?: number };

const RULES: Rule[] = [
  { kind: "Chat shells", match: /^(conversation|thread|chat|chat shell|chat panel|chat body|messages)$/, reject: /header|input|composer|empty|bubble|icon|row/, min: 8, cap: 16 },
  { kind: "Chat composer", match: /^(composer|composer wrap|composer bar|chat input|message input|reply box|prompt box|ask box)$/, min: 2, max: 26 },
  { kind: "Settings panels", match: /^(settings|preferences|settings panel|settings view|settings screen|settings modal|run settings)$/, reject: /row|icon|link|item/, min: 5 },
  { kind: "Sidebar panels", match: /^(sidebar|side panel|icon rail|rail|left panel|nav rail)$/, min: 8, cap: 16 },
  { kind: "Headers", match: /^(top navigation|navbar|nav bar|app header|page header|header|top bar|app bar|chat header|site header)$/, reject: /table|column|hero|section/, min: 3, cap: 16 },
  { kind: "Toolbars", match: /(tool ?bar|editor bar|format bar|actions bar|command bar)/, min: 2 },
  { kind: "Navigation", match: /^(navigation|nav links|links|main menu|menu|breadcrumb|footer nav|footer links|footer columns)$/, reject: /account|settings|user/, min: 3, cap: 20 },
  { kind: "Footers", match: /^(footer)$/, min: 4, cap: 12 },
  { kind: "Forms", match: /^(form|checkout form|delivery address|contact form|signup form|sign up form|newsletter form)$/, min: 4 },
  { kind: "Fields", match: /^(full name|email address|password|phone number|street address|postal code|message|subject|name|email|company)$/, min: 2, max: 4, needs: ["Input"] },
  { kind: "Tables and lists", match: /^(table|data table|rows|order lines|cart lines|transactions|invoices|sessions table|keys table|list)$/, min: 4 },
  { kind: "Cards", match: /(card|tile)$/, reject: /stat|pricing|plan|sign-?up/, min: 4, cap: 16 },
  { kind: "Pricing", match: /^(plans|pricing|pricing view|pricing screen|pricing table|plan cards|tiers|pricing cards)$/, min: 5, cap: 16 },
  { kind: "Empty states", match: /^(empty|empty state|no [a-z].*|nothing.*|your (cart|bag) is empty.*|no results.*|no product.*)$/, min: 3, max: 14 },
  { kind: "Onboarding", match: /^(welcome|onboarding|get started|getting started|setup|steps?)$/, min: 3 },
  { kind: "Notifications", match: /(toast|notification|banner|alert|announcement|snackbar|notice)$/, reject: /browser/, min: 2, max: 18 },
  { kind: "Modals and drawers", match: /^(modal|dialog|drawer|sheet|popover|overlay|cart bar|bottom bar|settings modal)$/, min: 2, max: 45 },
  { kind: "Tabs", match: /^(tabs?|category tabs|department tabs|segmented|segmented control)$/, min: 2, max: 16, cap: 12 },
  { kind: "Filters", match: /^(filters|filter bar|filter panel|facets|sort|refine)$/, min: 2, max: 22 },
  { kind: "Dashboards and stats", match: /^(dashboard|overview|kpi|stats|metrics|analytics|stat cards|chart|charts|sparkline)$/, min: 3, cap: 16 },
  { kind: "Media and galleries", match: /^(gallery|photos|images|media|carousel|thumbnails|image grid|hero image|art)$/, min: 3, needs: ["Image"], cap: 16 },
  { kind: "Comments and activity", match: /^(comments?|reviews?|activity|feed|notes|timeline|history)$/, min: 2 },
  { kind: "Search", match: /^(search|search bar|search box|command|omnibar|suggestions|command menu)$/, min: 2, max: 22 },
  { kind: "Profile and account", match: /^(profile|account|avatar|user menu|account menu|profile card)$/, min: 2 },
  { kind: "Sign-in screens", match: /^(login view|login screen|sign in view|signin view|signup view|sign up view|auth card|login card|login form|sign-?in form|auth screen)$/, min: 4 },
];

/** A shape-and-text fingerprint: ids and colours dropped, so clones of one design collapse. */
function fingerprint(node: ForgeNode): string {
  const text = String(node.props.text ?? node.props.placeholder ?? node.props.alt ?? "");
  const shape = `${node.type}:${node.name.replace(/\d+/g, "#").toLowerCase().slice(0, 24)}:${text.slice(0, 24)}`;
  return `${shape}(${node.children.map(fingerprint).join(",")})`;
}

const hits = new Map<string, { templates: Set<string>; distinct: Map<string, { template: string; trail: string; nodes: number }>; raw: number }>();
for (const rule of RULES) hits.set(rule.kind, { templates: new Set(), distinct: new Map(), raw: 0 });

for (const meta of TEMPLATE_CATALOG) {
  const root = await buildCatalogTemplate(meta.id);
  if (!root) continue;
  const walk = (node: ForgeNode, depth: number, trail: string) => {
    if (depth > 0 && depth <= 4) {
      const name = node.name.toLowerCase();
      const nodes = countNodes(node);
      for (const rule of RULES) {
        if (!rule.match.test(name)) continue;
        if (rule.reject?.test(name)) continue;
        if (rule.min && nodes < rule.min) continue;
        if (rule.max && nodes > rule.max) continue;
        if (node.props.view) continue;
        if (rule.needs) {
          const types = new Set<string>();
          const collect = (n: ForgeNode) => { types.add(n.type); n.children.forEach(collect); };
          collect(node);
          if (!rule.needs.every((want) => types.has(want))) continue;
        }
        const bucket = hits.get(rule.kind)!;
        bucket.raw += 1;
        bucket.templates.add(meta.id);
        const print = fingerprint(node);
        if (!bucket.distinct.has(print)) bucket.distinct.set(print, { template: meta.id, trail: trail || node.name, nodes });
      }
    }
    if (depth >= 4) return;
    node.children.forEach((child) => walk(child, depth + 1, trail ? `${trail} / ${child.name}` : child.name));
  };
  walk(root, 0, "");
}

let total = 0;
for (const [kind, bucket] of hits) {
  const rule = RULES.find((r) => r.kind === kind)!;
  total += Math.min(bucket.distinct.size, rule.cap ?? bucket.distinct.size);
  const take = Math.min(bucket.distinct.size, rule.cap ?? bucket.distinct.size);
  console.log(`\n${kind}: ${take} would ship (${bucket.distinct.size} distinct, ${bucket.raw} raw) from ${bucket.templates.size} templates`);
  for (const piece of [...bucket.distinct.values()].slice(0, 3)) console.log(`   ${piece.template} · ${piece.trail} (${piece.nodes} nodes)`);
}
console.log(`\nTOTAL pieces that would ship: ${total} across ${hits.size} kinds`);
