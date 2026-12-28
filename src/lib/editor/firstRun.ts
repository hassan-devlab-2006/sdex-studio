/**
 * First run: two sites, not an empty workspace.
 *
 * The one gesture this app is built on is dragging a section out of one site and into another, and a
 * blank editor cannot show it: there is nothing to drag and nowhere to drop. So a first run opens
 * with two sites built from templates that already exist - a landing page as Site A and a storefront
 * as Site B - and the ghost hand points at them.
 *
 * Only a first run. Once the flag is set, or once there is any work at all, this never adds anything:
 * a returning person's workspace is theirs, and seeding it again would be the app writing pages they
 * did not ask for.
 */

import type { ForgeProject } from "@/lib/ast/types";
import { DEFAULT_THEME } from "@/lib/ast/theme";
import { TEMPLATES } from "@/lib/ast/templates";
import { uniqueIds } from "@/lib/ast/templates/loaders";
import { newProjectId } from "@/lib/projects";

const SEEDED_KEY = "sdex:onboarding:seeded";

/** The two sites a first run opens with: a landing page, and a storefront to drag into it. */
export const DEMO_SITES = [
  { templateId: "tpl_landing", name: "Site A" },
  { templateId: "tpl_storefront", name: "Site B" },
] as const;

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** True once the demo has been laid down on this browser. */
export function demoSeeded(): boolean {
  try {
    return storage()?.getItem(SEEDED_KEY) === "1";
  } catch {
    return false;
  }
}

/** Record that the demo is down, so a later empty workspace stays empty. */
export function markDemoSeeded(): void {
  try {
    storage()?.setItem(SEEDED_KEY, "1");
  } catch {
    /* storage refused: the seed still stands for this session */
  }
}

/**
 * The two demo sites, or null when they should not be built: the person already has work, the demo
 * is already down, or a template is missing from this build.
 */
export function seedDemoProjects(existing: Iterable<string> = []): ForgeProject[] | null {
  const taken = new Set(existing);
  const projects: ForgeProject[] = [];
  for (const site of DEMO_SITES) {
    const template = TEMPLATES.find((entry) => entry.id === site.templateId);
    if (!template) return null;
    const id = newProjectId(taken);
    taken.add(id);
    // Each template numbers its own nodes from one, so two templates on one canvas would share ids.
    projects.push({ id, name: site.name, ast: uniqueIds(template.build()), theme: { ...DEFAULT_THEME } });
  }
  return projects;
}
