/**
 * What the agent can do and what it can see.
 *
 * Every tool here is intent-level: one call is one undo step, because each one lands as a single
 * commit through the same command path the buttons use. Reads come back with the project's revision
 * so a stale answer cannot be used silently.
 *
 * The context is budgeted, not dumped: a compact outline of the page, the theme tokens, the open
 * project and the selection. When the outline would not fit the budget the model gets the outline
 * without text and asks for detail by id.
 */

import { PRESETS } from "@/lib/ast/library";
import type { ForgeNode, ForgeProject } from "@/lib/ast/types";
import { planLine, type PlanRun } from "./plan";

export type ToolResult = { ok: true; result: unknown; revision: number } | { ok: false; error: string; revision: number };

export type ToolContext = {
  projects: ForgeProject[];
  activeProject: ForgeProject;
  page: string;
  selection: string[];
  revision: number;
  /** One intent, applied through the editor's own command path: one commit, one undo step. */
  commit: (label: string, change: (ast: ForgeNode) => ForgeNode | { error: string }) => { ok: true } | { ok: false; error: string };
  /** A new project, opened and ready. The agent needs a clean document, not somebody's template. */
  newProject: (name: string) => { ok: true; id: string; name: string } | { ok: false; error: string };
  select: (ids: string[]) => void;
  /** The project this run is building in. Set once the run has one, and then it is a constraint. */
  runProjectId?: string;
  /** The run's page plan. When it is set, it is the only source of screen names. */
  plan?: PlanRun;
};

/** Rough token cost, the same rule of thumb the context builder uses. */
const tokens = (text: string) => Math.ceil(text.length / 4);

export const CONTEXT_TOKEN_BUDGET = 2400;

function textOf(node: ForgeNode): string {
  const t = node.props?.text;
  return typeof t === "string" ? t.replace(/\s+/g, " ").trim() : "";
}

function walk(root: ForgeNode, visit: (node: ForgeNode, depth: number, parent: ForgeNode | null) => void) {
  const go = (node: ForgeNode, depth: number, parent: ForgeNode | null) => {
    visit(node, depth, parent);
    for (const child of node.children) go(child, depth + 1, node);
  };
  go(root, 0, null);
}

export function findNode(root: ForgeNode, id: string): ForgeNode | null {
  let found: ForgeNode | null = null;
  walk(root, (n) => {
    if (n.id === id) found = n;
  });
  return found;
}

export function parentOf(root: ForgeNode, id: string): ForgeNode | null {
  let found: ForgeNode | null = null;
  walk(root, (n, _d, parent) => {
    if (n.id === id) found = parent;
  });
  return found;
}

function pathOf(root: ForgeNode, id: string): string {
  const names: string[] = [];
  let cur = parentOf(root, id);
  for (let i = 0; i < 5 && cur; i++) {
    names.unshift(`${cur.type} "${cur.name}"`);
    cur = parentOf(root, cur.id);
  }
  return names.join(" > ");
}

/** The outline the model reads first: ids, types, names and short text, indented by depth. */
export function outline(root: ForgeNode, opts: { withText: boolean }): string {
  const lines: string[] = [];
  walk(root, (n, depth) => {
    const t = textOf(n);
    const shown = opts.withText && t ? ` · ${t.slice(0, 48)}` : "";
    lines.push(`${"  ".repeat(depth)}${n.id} ${n.type} "${n.name}"${shown}`);
  });
  return lines.join("\n");
}

/**
 * The context for a turn. Compact by default; if the full outline would blow the budget it drops the
 * text and says so, and the model can ask for any node by id.
 */
export function buildContext(ctx: ToolContext, viewport: string): { text: string; tokens: number; mode: "full" | "outline" } {
  const root = ctx.activeProject.ast;
  const head = [
    `Working on: ${ctx.activeProject.name} → ${ctx.page}`,
    `Project id: ${ctx.activeProject.id}`,
    `Projects: ${ctx.projects.map((p) => `${p.name}${p.id === ctx.activeProject.id ? " (open)" : ""}`).join(", ")}`,
    `Viewport: ${viewport}`,
    `Revision: ${ctx.revision}`,
  ].join("\n");

  const plan = ctx.plan?.pages.length ? `\nPage plan: ${planLine(ctx.plan, root)}` : "";

  const full = outline(root, { withText: true });
  if (tokens(head + full) <= CONTEXT_TOKEN_BUDGET) {
    const selected = ctx.selection
      .slice(0, 8)
      .map((id) => {
        const n = findNode(root, id);
        return n ? `${n.type} "${n.name}" in ${pathOf(root, id)}${textOf(n) ? `, text: "${textOf(n).slice(0, 160)}"` : ""} (id ${id})` : null;
      })
      .filter(Boolean);
    const sel = selected.length ? `\nSelection:\n${selected.map((s) => `- ${s}`).join("\n")}` : "\nSelection: none";
    const theme = ctx.activeProject.theme ? `\nTheme: ${JSON.stringify(ctx.activeProject.theme).slice(0, 600)}` : "";
    return { text: `${head}${sel}${theme}${plan}\nPage tree:\n${full}`, tokens: tokens(`${head}${sel}${theme}${plan}${full}`), mode: "full" };
  }

  const bare = outline(root, { withText: false });
  const note = `\nThe page tree is large, so this is the outline without text. Use get_node_detail with an id for one node, search_nodes to find text, get_node_children for a subtree.`;
  return { text: `${head}${note}${plan}\nPage tree outline:\n${bare}`, tokens: tokens(`${head}${note}${plan}${bare}`), mode: "outline" };
}

export type ToolDef = { name: string; description: string; parameters: Record<string, unknown> };

const obj = (properties: Record<string, unknown>, required: string[] = []) => ({ type: "object", properties, required });

/** The reads. Every one returns the revision it answered from. */
export const READ_TOOLS: ToolDef[] = [
  {
    name: "inspect_workspace",
    description: "List the projects in this workspace and which one is open, with the page and the revision.",
    parameters: obj({}),
  },
  {
    name: "inspect_page",
    description: "The outline of the page being edited: every block with its id, type, name and a short text. Call this before editing anything.",
    parameters: obj({ with_text: { type: "boolean", description: "Include each block's text, cut short. Default true." } }),
  },
  {
    name: "get_page_outline",
    description: "The same outline as inspect_page, for a named page of the open project.",
    parameters: obj({ page: { type: "string" } }, ["page"]),
  },
  {
    name: "get_node_detail",
    description: "Everything about one block: its props, its style, its children ids and where it sits. Use when you need to change a block precisely.",
    parameters: obj({ node_id: { type: "string" } }, ["node_id"]),
  },
  {
    name: "get_node_children",
    description: "The direct children of a block, in order.",
    parameters: obj({ node_id: { type: "string" } }, ["node_id"]),
  },
  {
    name: "search_nodes",
    description: "Find blocks by text, name or type. scope is page (default) or project.",
    parameters: obj({ query: { type: "string" }, scope: { type: "string", enum: ["page", "project"] } }, ["query"]),
  },
  {
    name: "list_sections",
    description: "The ready-made sections add_section can place, with the id to pass and what it contains.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "get_component_usage",
    description: "How many of each block type the page uses, so you can keep the page consistent.",
    parameters: obj({}),
  },
  {
    name: "get_related_nodes",
    description: "The block's parent, its siblings and its children in one answer, so you can edit in context.",
    parameters: obj({ node_id: { type: "string" } }, ["node_id"]),
  },
];

/**
 * The screen a name means, matched without case: a model writes "pricing" for the page it called
 * "Pricing", and a name that matches nothing is a mistake to report, not a new screen.
 */
export function resolveScreen(root: ForgeNode, name: string): string | null {
  const wanted = name.trim().toLowerCase();
  if (!wanted) return null;
  return screens(root).find((s) => s.toLowerCase() === wanted) ?? null;
}

/** Every screen name in the tree: a top-level block's props.view, pipes mean it shows on several. */
export function screens(root: ForgeNode): string[] {
  const names = new Set<string>();
  for (const child of root.children) {
    if (typeof child.props.view !== "string") continue;
    for (const part of child.props.view.split("|")) if (part.trim()) names.add(part.trim());
  }
  return [...names];
}

export function runRead(name: string, args: Record<string, unknown>, ctx: ToolContext): ToolResult {
  const root = ctx.activeProject.ast;
  const rev = ctx.revision;
  const id = typeof args.node_id === "string" ? args.node_id : "";
  switch (name) {
    case "inspect_workspace":
      return {
        ok: true,
        revision: rev,
        result: {
          open: { id: ctx.activeProject.id, name: ctx.activeProject.name, page: ctx.page },
          projects: ctx.projects.map((p) => ({ id: p.id, name: p.name })),
          revision: rev,
        },
      };
    case "list_sections": {
      return {
        ok: true,
        revision: rev,
        result: { sections: PRESETS.map((p) => ({ id: p.id, label: p.label, group: p.group })), revision: rev },
      };
    }
    case "inspect_page":
    case "get_page_outline": {
      const withText = args.with_text !== false;
      const asked = typeof args.page === "string" ? args.page.trim() : typeof args.page_id === "string" ? args.page_id.trim() : "";
      if (!asked || asked.toLowerCase() === ctx.page.trim().toLowerCase()) {
        return { ok: true, revision: rev, result: { page: ctx.page, revision: rev, outline: outline(root, { withText }) } };
      }
      const page = resolveScreen(root, asked);
      if (!page) return { ok: false, error: `no page named ${asked}. The pages are: ${screens(root).join(", ")}`, revision: rev };
      // Blocks with no view show on every page; the rest only where their view names this page.
      const shown = root.children.filter((c) => typeof c.props.view !== "string" || c.props.view.split("|").some((v) => v.trim() === page));
      return { ok: true, revision: rev, result: { page, revision: rev, outline: outline({ ...root, children: shown }, { withText }) } };
    }
    case "get_node_detail": {
      const node = findNode(root, id);
      if (!node) return { ok: false, error: `no block with id ${id}`, revision: rev };
      return {
        ok: true,
        revision: rev,
        result: {
          id: node.id,
          type: node.type,
          name: node.name,
          path: pathOf(root, id),
          props: node.props,
          style: node.style,
          children: node.children.map((c) => ({ id: c.id, type: c.type, name: c.name })),
          revision: rev,
        },
      };
    }
    case "get_node_children": {
      const node = findNode(root, id);
      if (!node) return { ok: false, error: `no block with id ${id}`, revision: rev };
      return { ok: true, revision: rev, result: { id, children: node.children.map((c) => ({ id: c.id, type: c.type, name: c.name, text: textOf(c).slice(0, 80) })), revision: rev } };
    }
    case "search_nodes": {
      const q = String(args.query ?? "").toLowerCase();
      const hits: { id: string; type: string; name: string; text: string; path: string }[] = [];
      walk(root, (n) => {
        const t = textOf(n);
        if (n.id.toLowerCase().includes(q) || n.type.toLowerCase().includes(q) || n.name.toLowerCase().includes(q) || t.toLowerCase().includes(q)) {
          hits.push({ id: n.id, type: n.type, name: n.name, text: t.slice(0, 80), path: pathOf(root, n.id) });
        }
      });
      return { ok: true, revision: rev, result: { query: q, count: hits.length, hits: hits.slice(0, 40), revision: rev } };
    }
    case "get_component_usage": {
      const counts: Record<string, number> = {};
      walk(root, (n) => {
        counts[n.type] = (counts[n.type] ?? 0) + 1;
      });
      return { ok: true, revision: rev, result: { counts, revision: rev } };
    }
    case "get_related_nodes": {
      const node = findNode(root, id);
      if (!node) return { ok: false, error: `no block with id ${id}`, revision: rev };
      const parent = parentOf(root, id);
      return {
        ok: true,
        revision: rev,
        result: {
          id,
          parent: parent ? { id: parent.id, type: parent.type, name: parent.name } : null,
          siblings: (parent?.children ?? []).map((c) => ({ id: c.id, type: c.type, name: c.name })),
          children: node.children.map((c) => ({ id: c.id, type: c.type, name: c.name })),
          revision: rev,
        },
      };
    }
    default:
      return { ok: false, error: `unknown read tool ${name}`, revision: rev };
  }
}

export const READ_TOOL_NAMES = new Set(READ_TOOLS.map((t) => t.name));
