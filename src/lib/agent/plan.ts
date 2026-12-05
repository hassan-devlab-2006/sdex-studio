/**
 * The page plan for a run that builds a multi-page site.
 *
 * A run makes its page list once, before it builds anything, and that list is the only place screen
 * names come from: the model picks a page off it and cannot invent one. Whether a page is finished
 * is computed from the document, never claimed by the model: a page is done when it carries at
 * least PAGE_MIN_SECTIONS sections and PAGE_MIN_BLOCKS blocks. A run cannot quietly end with a page
 * still open, and one page cannot spend the whole budget, because after PAGE_STEP_BUDGET calls on a
 * page that is still open the run moves to the next open one.
 *
 * Everything here is a pure function of the plan and the tree, so the loop, the tools and the tests
 * all agree on what "done" means.
 */

import type { ForgeNode } from "@/lib/ast/types";

export type PlanPage = { name: string; status: "pending" | "done" };

export type PlanRun = {
  pages: PlanPage[];
  /** The page the run is building now: the first one still open. */
  target: string | null;
  /** Calls spent on the target since it became the target. */
  stepsOnTarget: number;
  /** Extra passes already run to finish the plan. */
  passes: number;
};

/** A finished page: two sections at least, and enough blocks to be a page and not a header. */
export const PAGE_MIN_SECTIONS = 2;
export const PAGE_MIN_BLOCKS = 8;
/** Calls one page may use before the run gives the rest of the budget to the next open page. */
export const PAGE_STEP_BUDGET = 12;
/** A plan longer than this is not a site a single run can finish. */
export const MAX_PAGES = 12;
/** Extra passes to finish open pages. Capped so a run cannot spin. */
export const MAX_EXTRA_PASSES = 2;

const clean = (name: unknown) => (typeof name === "string" ? name.trim().replace(/\s+/g, " ") : "");
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Trim, drop blanks, and fold names that differ only by case into one page. */
export function cleanPageNames(input: unknown): string[] {
  const list = Array.isArray(input) ? input : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const name = clean(raw);
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
    if (out.length >= MAX_PAGES) break;
  }
  return out;
}

export function startPlan(names: unknown): PlanRun {
  const pages = cleanPageNames(names).map((name) => ({ name, status: "pending" as const }));
  return { pages, target: pages[0]?.name ?? null, stepsOnTarget: 0, passes: 0 };
}

export function planNames(run: PlanRun | null | undefined): string[] {
  return (run?.pages ?? []).map((p) => p.name);
}

/** Whether a block shows on a page. props.view holds names separated by |, matched without case. */
export function onPage(node: ForgeNode, page: string): boolean {
  const view = typeof node.props?.view === "string" ? node.props.view : "";
  const wanted = page.trim().toLowerCase();
  return view.split("|").some((v) => v.trim().toLowerCase() === wanted);
}

function descendants(node: ForgeNode): number {
  return node.children.reduce((n, c) => n + 1 + descendants(c), 0);
}

/**
 * What a page carries right now: its top-level sections and every block on them, section included.
 * The empty screen a plan creates for a page is not a section: it is the page waiting to be built,
 * and counting it would let one section look like a finished page.
 */
export function pageStats(root: ForgeNode, page: string): { sections: number; blocks: number } {
  const shown = root.children.filter((c) => onPage(c, page) && c.children.length > 0);
  return { sections: shown.length, blocks: shown.reduce((n, c) => n + 1 + descendants(c), 0) };
}

/** The deterministic test a page must pass before it counts as built. */
export function pageFilled(root: ForgeNode, page: string): { ok: boolean; sections: number; blocks: number; reason?: string } {
  const { sections, blocks } = pageStats(root, page);
  // A planned page starts as one empty screen, so "empty" is one block and no content.
  if (blocks <= 1) return { ok: false, sections, blocks, reason: "empty, nothing on it yet" };
  if (sections < PAGE_MIN_SECTIONS) {
    return { ok: false, sections, blocks, reason: `${plural(sections, "section", "sections")}, a finished page needs ${PAGE_MIN_SECTIONS}` };
  }
  if (blocks < PAGE_MIN_BLOCKS) {
    return { ok: false, sections, blocks, reason: `${plural(blocks, "block", "blocks")}, a finished page needs ${PAGE_MIN_BLOCKS}` };
  }
  return { ok: true, sections, blocks };
}

/** Statuses recomputed from the document, and the target set to the first page still open. */
export function syncPlan(run: PlanRun, root: ForgeNode): PlanRun {
  const pages = run.pages.map((p) => ({ ...p, status: pageFilled(root, p.name).ok ? ("done" as const) : ("pending" as const) }));
  const target = pages.find((p) => p.status === "pending")?.name ?? null;
  return { ...run, pages, target, stepsOnTarget: target === run.target ? run.stepsOnTarget : 0 };
}

/**
 * One call happened. The page that used its budget without filling gives way to the next open page,
 * so a page the model is stuck on cannot eat the budget the other pages need.
 */
export function afterStep(run: PlanRun, root: ForgeNode): PlanRun {
  const next = syncPlan(run, root);
  if (!next.target) return next;
  const steps = next.stepsOnTarget + 1;
  if (steps < PAGE_STEP_BUDGET) return { ...next, stepsOnTarget: steps };
  const rest = next.pages.filter((p) => p.status === "pending" && p.name !== next.target);
  if (!rest.length) return { ...next, stepsOnTarget: steps };
  return { ...next, target: rest[0]!.name, stepsOnTarget: 0 };
}

export function openPages(run: PlanRun, root: ForgeNode): PlanPage[] {
  return syncPlan(run, root).pages.filter((p) => p.status === "pending");
}

/** The step budget for one pass: a page's own steps, not one ceiling for the whole run. */
export function passBudget(run: PlanRun, root: ForgeNode): number {
  const open = openPages(run, root).length || 1;
  return Math.min(60, PAGE_STEP_BUDGET * open + 4);
}

/** One line for the model: every page, whether it is done, and what is on it. */
export function planLine(run: PlanRun, root: ForgeNode): string {
  if (!run.pages.length) return "";
  return run.pages
    .map((p) => {
      const s = pageStats(root, p.name);
      return `${p.name} ${pageFilled(root, p.name).ok ? "done" : "open"} (${plural(s.sections, "section", "sections")}, ${plural(s.blocks, "block", "blocks")})`;
    })
    .join(" · ");
}

/** What the model reads at the start of an extra pass. */
export function reminder(run: PlanRun, root: ForgeNode): string {
  const open = openPages(run, root);
  const lines = open.map((p) => {
    const s = pageStats(root, p.name);
    return `${p.name}: ${pageFilled(root, p.name).reason ?? "not finished"} (${s.sections} sections, ${s.blocks} blocks)`;
  });
  return [
    "The run is not finished. These pages are still open:",
    ...lines.map((l) => `- ${l}`),
    `Build them now, one page at a time, with add_section and view set to the page name. A page is done when it has at least ${PAGE_MIN_SECTIONS} sections and ${PAGE_MIN_BLOCKS} blocks. Do not create a new screen and do not rename one.`,
  ].join("\n");
}

export type PassVerdict = { end: "done" } | { end: "another-pass"; reminder: string } | { end: "unfinished"; message: string };

/**
 * What the loop does when a pass ends. Open pages get another pass until MAX_EXTRA_PASSES is used
 * up; after that the run ends as unfinished, in words the person can read, instead of a clean stop
 * over an empty page.
 */
export function passEnd(run: PlanRun, root: ForgeNode): PassVerdict {
  const open = openPages(run, root);
  if (!open.length) return { end: "done" };
  if (run.passes < MAX_EXTRA_PASSES) return { end: "another-pass", reminder: reminder(run, root) };
  const named = open.map((p) => {
    const s = pageStats(root, p.name);
    return `${p.name} (${plural(s.sections, "section", "sections")}, ${plural(s.blocks, "block", "blocks")})`;
  });
  return {
    end: "unfinished",
    message: `${named.length === 1 ? "This page is" : "These pages are"} still empty after ${MAX_EXTRA_PASSES + 1} passes: ${named.join(", ")}. The run stopped instead of calling it done.`,
  };
}

/** The plan as the model and the pane read it: name, state, and what the page carries right now. */
export function planStatus(
  run: PlanRun | null | undefined,
  root: ForgeNode,
): { name: string; status: string; sections: number; blocks: number }[] {
  if (!run?.pages.length) return [];
  return run.pages.map((p) => {
    const s = pageStats(root, p.name);
    return { name: p.name, status: pageFilled(root, p.name).ok ? "done" : "open", sections: s.sections, blocks: s.blocks };
  });
}
