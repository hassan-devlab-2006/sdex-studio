/**
 * The writes. One tool call is one intent, and one intent is one commit through the editor's own
 * command path, so a single agent action is a single undo step and the history can name the agent.
 *
 * Nothing here touches the project store directly: it hands the editor a new tree and the editor
 * commits it exactly as a button would.
 */

import type { ForgeNode } from "@/lib/ast/types";
import { PRESETS, buildPreset } from "@/lib/ast/library";
import { findNode, parentOf, screens, type ToolContext, type ToolDef, type ToolResult } from "./tools";

const obj = (properties: Record<string, unknown>, required: string[] = []) => ({ type: "object", properties, required });

export const WRITE_TOOLS: ToolDef[] = [
  {
    name: "edit_content",
    description:
      "Change one block: its words, its name, and any property such as a link target (go), an image source (src) or a placeholder. One call, one undo step, however many fields you change.",
    parameters: obj({ node_id: { type: "string" }, text: { type: "string" }, name: { type: "string" }, props: { type: "object" } }, ["node_id"]),
  },
  {
    name: "set_style",
    description: "Set style keys on a block, for example {\"fontSize\":\"18px\",\"color\":\"#fff\"}. Only the keys you pass change.",
    parameters: obj({ node_id: { type: "string" }, style: { type: "object" } }, ["node_id", "style"]),
  },
  {
    name: "insert_component",
    description: "Add a block inside a parent. type is one of the editor's element types (Section, Stack, Row, Grid, Card, Text, Heading, Button, Badge, Input, Image, Icon, Divider, Box).",
    parameters: obj(
      {
        parent_id: { type: "string" },
        type: { type: "string" },
        name: { type: "string" },
        text: { type: "string" },
        props: { type: "object" },
        style: { type: "object" },
        index: { type: "number" },
      },
      ["parent_id", "type"],
    ),
  },
  {
    name: "delete_elements",
    description: "Delete blocks by id. One call is one undo step.",
    parameters: obj({ node_ids: { type: "array", items: { type: "string" } } }, ["node_ids"]),
  },
  {
    name: "duplicate_elements",
    description: "Copy blocks, with their children, right after themselves. New ids are returned.",
    parameters: obj({ node_ids: { type: "array", items: { type: "string" } } }, ["node_ids"]),
  },
  {
    name: "create_project",
    description:
      "Start a new empty project and open it. Use this before building anything for a fresh brief, instead of building on top of whatever project happens to be open.",
    parameters: obj({ name: { type: "string" } }, ["name"]),
  },
  {
    name: "add_section",
    description:
      "Add a ready-made section to the page: navbar, hero, features, pricing, testimonials, faq, cta, footer, contact form, gallery, stats, team, newsletter, logo cloud, login card, product card. Pass the preset id (for example sec-hero) or its label (Hero). Sections land at the top level of the page unless you give a parent id.",
    parameters: obj({ preset: { type: "string" }, parent_id: { type: "string" }, index: { type: "number" }, view: { type: "string" } }, ["preset"]),
  },
  {
    name: "create_page",
    description: "Add a new empty screen to the project, named as given. Screens are top-level sections marked with props.view; the person switches between them with navigation.",
    parameters: obj({ name: { type: "string" } }, ["name"]),
  },
  {
    name: "rename_page",
    description: "Rename a screen. Every block on that screen, and the start screen, follow the new name.",
    parameters: obj({ from: { type: "string" }, to: { type: "string" } }, ["from", "to"]),
  },
  {
    name: "delete_page",
    description: "Delete a whole screen with everything on it. This is a large delete; only do it when the person asked for it.",
    parameters: obj({ name: { type: "string" } }, ["name"]),
  },
  {
    name: "show_page",
    description: "Bring a screen into view so the person sees it.",
    parameters: obj({ name: { type: "string" } }, ["name"]),
  },
  {
    name: "move_elements",
    description: "Move blocks into another parent at a position, or reorder them within their own parent.",
    parameters: obj({ node_ids: { type: "array", items: { type: "string" } }, parent_id: { type: "string" }, index: { type: "number" } }, ["node_ids", "parent_id"]),
  },
];

const uid = () => `n_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

function clone(node: ForgeNode): ForgeNode {
  return { ...node, id: uid(), children: node.children.map(clone) };
}

/** Apply a change to one node anywhere in the tree, returning a new tree. */
function mapTree(root: ForgeNode, id: string, change: (node: ForgeNode) => ForgeNode | null): ForgeNode {
  if (root.id === id) return change(root) ?? root;
  return { ...root, children: root.children.map((c) => mapTree(c, id, change)) };
}

function removeIds(root: ForgeNode, ids: Set<string>): ForgeNode {
  return { ...root, children: root.children.filter((c) => !ids.has(c.id)).map((c) => removeIds(c, ids)) };
}

function detach(root: ForgeNode, ids: Set<string>): { tree: ForgeNode; taken: ForgeNode[] } {
  const taken: ForgeNode[] = [];
  const go = (node: ForgeNode): ForgeNode => {
    const kept: ForgeNode[] = [];
    for (const child of node.children) {
      if (ids.has(child.id)) taken.push(child);
      else kept.push(go(child));
    }
    return { ...node, children: kept };
  };
  return { tree: go(root), taken };
}

function insertAt(root: ForgeNode, parentId: string, nodes: ForgeNode[], index: number | undefined): ForgeNode | null {
  const parent = findNode(root, parentId);
  if (!parent) return null;
  return mapTree(root, parentId, (node) => {
    const children = [...node.children];
    const at = typeof index === "number" && index >= 0 && index <= children.length ? index : children.length;
    children.splice(at, 0, ...nodes);
    return { ...node, children };
  });
}

export function runWrite(name: string, args: Record<string, unknown>, ctx: ToolContext): ToolResult {
  const rev = ctx.revision;
  // A run builds in one project. The map the model is told about is a hint; this is the rule: a run
  // that has a project cannot start a second one, and its writes land there or nowhere.
  const locked = ctx.runProjectId ?? "";
  if (locked && ctx.activeProject.id !== locked) {
    return {
      ok: false,
      error: `this run is building in project ${locked}. Its pages are the ones to work on; do not write into ${ctx.activeProject.id}.`,
      revision: rev,
    };
  }
  if (name === "create_project" && locked) {
    return {
      ok: false,
      error: `this run already has a project (${locked}). Add a page to it with create_page instead of starting a second project.`,
      revision: rev,
    };
  }
  const ids = Array.isArray(args.node_ids) ? (args.node_ids as string[]).filter((x) => typeof x === "string") : [];
  const one = typeof args.node_id === "string" ? args.node_id : "";

  switch (name) {
    case "edit_content": {
      const text = typeof args.text === "string" ? args.text : undefined;
      const label = typeof args.name === "string" ? args.name : undefined;
      const extra = (args.props && typeof args.props === "object" ? args.props : undefined) as Record<string, unknown> | undefined;
      if (extra && !Object.keys(extra).length && text === undefined && label === undefined) return { ok: false, error: "props is empty: nothing to change", revision: rev };
      if (text === undefined && label === undefined && !extra) return { ok: false, error: "nothing to change: pass text, name or props", revision: rev };
      const done = ctx.commit("Edited content", (ast) => {
        if (!findNode(ast, one)) return { error: `no block with id ${one}` };
        return mapTree(ast, one, (node) => ({
          ...node,
          name: label ?? node.name,
          props: { ...node.props, ...(text === undefined ? {} : { text }), ...(extra ?? {}) },
        }));
      });
      return done.ok ? { ok: true, revision: rev + 1, result: { changed: one, text, name: label } } : { ok: false, error: done.error, revision: rev };
    }
    case "set_style": {
      const style = (args.style ?? {}) as Record<string, string>;
      if (!Object.keys(style).length) return { ok: false, error: "no style keys given", revision: rev };
      const done = ctx.commit("Changed style", (ast) => {
        if (!findNode(ast, one)) return { error: `no block with id ${one}` };
        return mapTree(ast, one, (node) => ({ ...node, style: { ...node.style, ...style } }));
      });
      return done.ok ? { ok: true, revision: rev + 1, result: { changed: one, style } } : { ok: false, error: done.error, revision: rev };
    }
    case "insert_component": {
      const parentId = typeof args.parent_id === "string" ? args.parent_id : "";
      const type = typeof args.type === "string" ? args.type : "";
      if (!type) return { ok: false, error: "type is required", revision: rev };
      const node: ForgeNode = {
        id: uid(),
        type,
        name: typeof args.name === "string" && args.name ? args.name : type,
        props: { ...((args.props ?? {}) as Record<string, string>), ...(typeof args.text === "string" ? { text: args.text } : {}) },
        style: (args.style ?? {}) as Record<string, string>,
        children: [],
      };
      let inserted = false;
      const done = ctx.commit("Added a block", (ast) => {
        const next = insertAt(ast, parentId, [node], typeof args.index === "number" ? args.index : undefined);
        if (!next) return { error: `no parent with id ${parentId}` };
        inserted = true;
        return next;
      });
      return done.ok && inserted
        ? { ok: true, revision: rev + 1, result: { id: node.id, type, parent: parentId } }
        : { ok: false, error: done.ok ? "the block was not added" : done.error, revision: rev };
    }
    case "delete_elements": {
      if (!ids.length) return { ok: false, error: "no ids given", revision: rev };
      const done = ctx.commit("Deleted blocks", (ast) => {
        const missing = ids.filter((id) => !findNode(ast, id));
        if (missing.length) return { error: `no block with id ${missing.join(", ")}` };
        return removeIds(ast, new Set(ids));
      });
      return done.ok ? { ok: true, revision: rev + 1, result: { deleted: ids } } : { ok: false, error: done.error, revision: rev };
    }
    case "duplicate_elements": {
      if (!ids.length) return { ok: false, error: "no ids given", revision: rev };
      const made: string[] = [];
      const done = ctx.commit("Duplicated blocks", (ast) => {
        let next = ast;
        for (const id of ids) {
          const parent = parentOf(next, id);
          const node = findNode(next, id);
          if (!parent || !node) return { error: `no block with id ${id}` };
          const copy = clone(node);
          made.push(copy.id);
          const at = parent.children.findIndex((c) => c.id === id) + 1;
          const withCopy = insertAt(next, parent.id, [copy], at);
          if (!withCopy) return { error: `could not place the copy of ${id}` };
          next = withCopy;
        }
        return next;
      });
      return done.ok ? { ok: true, revision: rev + 1, result: { copies: made } } : { ok: false, error: done.error, revision: rev };
    }
    case "move_elements": {
      if (!ids.length) return { ok: false, error: "no ids given", revision: rev };
      const parentId = typeof args.parent_id === "string" ? args.parent_id : "";
      const done = ctx.commit("Moved blocks", (ast) => {
        if (!findNode(ast, parentId)) return { error: `no parent with id ${parentId}` };
        const { tree, taken } = detach(ast, new Set(ids));
        if (taken.length !== ids.length) return { error: "one of those blocks does not exist" };
        const next = insertAt(tree, parentId, taken, typeof args.index === "number" ? args.index : undefined);
        if (!next) return { error: `could not place the blocks in ${parentId}` };
        return next;
      });
      return done.ok ? { ok: true, revision: rev + 1, result: { moved: ids, into: parentId } } : { ok: false, error: done.error, revision: rev };
    }
    case "create_project": {
      const name = typeof args.name === "string" ? args.name.trim().slice(0, 60) : "";
      if (!name) return { ok: false, error: "name is required", revision: rev };
      const made = ctx.newProject(name);
      if (!made.ok) return { ok: false, error: made.error, revision: rev };
      return { ok: true, revision: rev + 1, result: { project: made.id, name: made.name, empty: true } };
    }
    case "add_section": {
      const wanted = typeof args.preset === "string" ? args.preset.trim().toLowerCase() : "";
      const preset = PRESETS.find((p) => p.id.toLowerCase() === wanted) ?? PRESETS.find((p) => p.label.toLowerCase() === wanted);
      if (!preset) return { ok: false, error: `no section called ${args.preset}`, revision: rev };
      const built = buildPreset(preset.id);
      if (!built) return { ok: false, error: `${preset.label} could not be built`, revision: rev };
      // A section lands on the screen the person is looking at unless the model names one, so a
      // build never leaves the start screen empty while the sections sit on screens nobody opened.
      const view = typeof args.view === "string" && args.view.trim() ? args.view.trim() : ctx.page;
      const node: ForgeNode = { ...built, id: uid(), props: view ? { ...built.props, view } : built.props };
      const parentId = typeof args.parent_id === "string" && args.parent_id ? args.parent_id : ctx.activeProject.ast.id;
      let placed = false;
      const done = ctx.commit(`Added ${preset.label}`, (ast) => {
        const next = insertAt(ast, parentId, [node], typeof args.index === "number" ? args.index : undefined);
        if (!next) return { error: `no parent with id ${parentId}` };
        placed = true;
        return next;
      });
      return done.ok && placed
        ? { ok: true, revision: rev + 1, result: { id: node.id, section: preset.label, parent: parentId, ...(view ? { view } : {}) } }
        : { ok: false, error: done.ok ? "the section was not added" : done.error, revision: rev };
    }
    case "create_page": {
      const name = typeof args.name === "string" ? args.name.trim() : "";
      if (!name) return { ok: false, error: "name is required", revision: rev };
      const node: ForgeNode = {
        id: uid(),
        type: "Section",
        name,
        props: { view: name },
        style: { display: "flex", flexDirection: "column", gap: "24px", padding: "48px 24px", width: "100%" },
        children: [],
      };
      let made = false;
      const done = ctx.commit("Added a page", (ast) => {
        const have = screens(ast);
        // "features" and "Features" are the same screen to a person reading navigation, so they are
        // the same screen here: the second one would sit in the document as a dead route nobody sees.
        const clash = have.find((existing) => existing.toLowerCase() === name.toLowerCase());
        if (clash) return { error: `a screen named ${clash} already exists, so do not create it again. The screens on this project are: ${have.join(", ")}. To put content on an existing screen, call add_section with view: "${clash}". To look at one, call show_page. To add a different screen, use a name that is not in that list.` };
        made = true;
        return { ...ast, children: [...ast.children, node] };
      });
      return done.ok && made ? { ok: true, revision: rev + 1, result: { page: name, id: node.id } } : { ok: false, error: done.ok ? "the page was not added" : done.error, revision: rev };
    }
    case "rename_page": {
      const from = typeof args.from === "string" ? args.from : "";
      const to = typeof args.to === "string" ? args.to.trim() : "";
      if (!from || !to) return { ok: false, error: "from and to are required", revision: rev };
      const done = ctx.commit("Renamed a page", (ast) => {
        if (!screens(ast).includes(from)) return { error: `no screen named ${from}` };
        const walk = (node: ForgeNode): ForgeNode => ({
          ...node,
          props: typeof node.props.view === "string"
            ? { ...node.props, view: node.props.view.split("|").map((v) => (v === from ? to : v)).join("|") }
            : node.props,
          children: node.children.map(walk),
        });
        const next = walk(ast);
        return ast.props.view0 === from ? { ...next, props: { ...next.props, view0: to } } : next;
      });
      return done.ok ? { ok: true, revision: rev + 1, result: { from, to } } : { ok: false, error: done.error, revision: rev };
    }
    case "delete_page": {
      const name = typeof args.name === "string" ? args.name.trim() : "";
      if (!name) return { ok: false, error: "name is required", revision: rev };
      let count = 0;
      const done = ctx.commit("Deleted a page", (ast) => {
        if (!screens(ast).includes(name)) return { error: `no screen named ${name}` };
        const kept = ast.children.filter((c) => {
          const views = typeof c.props.view === "string" ? c.props.view.split("|").map((v) => v.trim()) : [];
          const drop = views.includes(name);
          if (drop) count += 1;
          return !drop;
        });
        if (count === 0) return { error: `no blocks belong to screen ${name}` };
        if (!kept.length) return { error: "that is the only screen on the page" };
        const rest = screens({ ...ast, children: kept });
        const next: ForgeNode = { ...ast, children: kept };
        return ast.props.view0 === name ? { ...next, props: { ...next.props, view0: rest[0] ?? "" } } : next;
      });
      return done.ok ? { ok: true, revision: rev + 1, result: { deleted: name, blocks: count } } : { ok: false, error: done.error, revision: rev };
    }
    case "show_page": {
      const name = typeof args.name === "string" ? args.name : "";
      const done = ctx.commit("Showed a page", (ast) => {
        if (!screens(ast).includes(name)) return { error: `no screen named ${name}` };
        return { ...ast, props: { ...ast.props, view0: name } };
      });
      return done.ok ? { ok: true, revision: rev + 1, result: { showing: name } } : { ok: false, error: done.error, revision: rev };
    }
    default:
      return { ok: false, error: `unknown write tool ${name}`, revision: rev };
  }
}
