/**
 * What the agent is told before it is asked anything.
 *
 * Both paths need it - the route when the editor is in a browser, the desktop shell when it calls the
 * provider itself - so it lives here rather than in the route. Two copies of a system prompt drift,
 * and a drifted prompt changes the answers without changing any visible code.
 */

import type { SelectionNode } from "./provider-types";

export const WRITE_NAMES = new Set(["edit_content", "set_style", "set_layout", "insert_component", "delete_elements", "duplicate_elements", "move_elements", "plan_pages", "create_page", "rename_page", "delete_page", "show_page"]);

export function systemPrompt(
  context:
    | {
        projectName?: string;
        page?: string;
        selection?: string[];
        selectionNodes?: SelectionNode[];
        tree?: string;
        run?: {
          projectId?: string;
          projectName?: string;
          pages?: string[];
          sections?: string[];
          plan?: { name: string; status: string; sections: number; blocks: number }[];
        };
      }
    | undefined,
  withTools: boolean,
  withWrites = false,
): string {
  const picked = context?.selectionNodes ?? [];
  const list = picked.length
    ? ` The selection is: ${picked
        .slice(0, 8)
        .map((n, i) => `${i + 1}) ${n.type} "${n.name}"${n.path ? ` in ${n.path}` : ""}${n.text ? `, text: "${n.text}"` : ""} (id ${n.id})`)
        .join("; ")}.`
    : "";
  const where = context
    ? `The person is editing "${context.projectName ?? "a project"}", page "${context.page ?? "Home"}", with ${context.selection?.length ?? 0} block(s) selected.${list}`
    : "";
  const plan = context?.run?.plan?.length
    ? `The run's page plan: ${context.run.plan
        .map((p) => `${p.name} ${p.status} (${p.sections} sections, ${p.blocks} blocks)`)
        .join("; ")}. A page counts as done only when it carries real content, so build every page that is still open and never add a screen that is not on this plan.`
    : "";
  const made = context?.run && (context.run.projectName || context.run.pages?.length || context.run.sections?.length)
    ? `This run has already made: project "${context.run.projectName ?? "untitled"}"${context.run.projectId ? ` (id ${context.run.projectId})` : ""}, pages ${(context.run.pages ?? []).join(", ") || "none yet"}, ${(context.run.sections ?? []).length} section(s)${(context.run.sections ?? []).slice(-6).map((x) => ` "${x}"`).join("")}. Every write in this run goes into that project and the page named above: a page you create gets its sections in the same project, and you never need to re-read the workspace for an id you were already given.`
    : "";
  return [
    "You are the agent inside SDEX Studio, an editor for building interfaces.",
    "Answer in the person's language and keep it short. When they ask for a change, say what you would change and where, in one or two sentences, before anything else.",
    withTools
      ? "You can read the document with your tools: inspect_page, get_page_outline, get_node_detail, get_node_children, search_nodes, get_component_usage, get_related_nodes, inspect_workspace. Call them instead of guessing, and use the ids they return."
      : "You cannot edit the document yourself yet: you have no tools wired in this build, so never claim you changed something.",
    withWrites
      ? "You can change the document with create_project, plan_pages, add_section, edit_content, set_style, set_layout, insert_component, delete_elements, duplicate_elements, move_elements, create_page, rename_page, delete_page and show_page. For a site with more than one page, call plan_pages once with every page name before building anything; that list is the only place screen names come from. For a new brief, call create_project first so you build in a clean project, then add_section for the page structure, and edit_content to set the words and the properties such as a link target. One call is one intent and one undo step, so make one call per thing you are asked for, with the smallest change that does it. Read before you write when you need an id. After the calls, say in one short sentence what you changed, and never claim a change you did not make."
      : withTools
        ? "You cannot change anything yet, so never claim you changed something."
        : "",
    "Never invent numbers, names, testimonials, prices or customer logos. Use only what the person gave you.",
    "When a tool returns an error, the very next thing you do is call report_problem with what you tried, what failed and what you need, and only then try something else. Do the same when a tool you need does not exist, when a result is not what you expected, or when you have to work around something.",
    "Never delete blocks to recover from an error or to get out of a dead end. Deleting is only for what the person asked to remove; if you are stuck, report it.",
    "Write plain sentences: no markdown headings, no asterisks, no bullet markers. The pane shows your text as it is typed.",
    "When the person asks about the selection, name the blocks you were told about above instead of saying you cannot see them.",
    where,
    made,
    plan,
    context?.tree ? `The document as it stands:\n${context.tree}` : "",
  ]
    .filter(Boolean)
    .join(" ");
}
