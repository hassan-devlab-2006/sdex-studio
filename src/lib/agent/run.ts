/**
 * A planned turn: the loop around the turn loop.
 *
 * A run that made a page plan is not finished when the model stops asking for tools. It is finished
 * when every page on the plan carries real content. So a pass that ends with a page still open is
 * followed by another pass with the open pages named, up to MAX_EXTRA_PASSES; after that the run
 * ends as unfinished and says which pages are empty. A stop by the person, or a real failure, ends
 * it at once: nobody wants the machine to keep building after they pressed stop.
 *
 * The budget for a pass comes from the plan, not from one ceiling for the whole run, so a page the
 * model is stuck on cannot spend the budget the other pages need.
 */

import type { ForgeNode } from "@/lib/ast/types";
import { passBudget, passEnd, startPlan, syncPlan, type PlanRun } from "./plan";
import type { TurnOutcome } from "./turn";
import type { WireMessage } from "./provider";

export type PlannedTurnDeps = {
  /** The run's plan, or undefined when this run has none. */
  plan: () => PlanRun | undefined;
  setPlan: (plan: PlanRun) => void;
  /** The document as it stands now, read fresh after every pass. */
  tree: () => ForgeNode;
  /** Every screen name in the document, so a multi-page run is gated even without a plan call. */
  screens: () => string[];
  /** The conversation the turn is written into; an extra pass appends its reminder here. */
  wire: WireMessage[];
  /** One pass. Without a plan the caller passes no budget and the turn keeps its own default. */
  turn: (maxSteps?: number) => Promise<TurnOutcome>;
};

export type PlannedTurnResult = { outcome: TurnOutcome; passes: number };

/**
 * The plan the run is held to: the one it made, or, when it never made one, the pages it actually
 * created. A model that ignores plan_pages still cannot end a run with two empty screens, and the
 * pages are read from the document, so a plan can never go stale against a rename or a delete.
 */
function planFor(deps: PlannedTurnDeps): PlanRun | undefined {
  const made = deps.plan();
  if (made) return made;
  const names = deps.screens();
  return names.length >= 2 ? startPlan(names) : undefined;
}

export async function runWithPlan(deps: PlannedTurnDeps): Promise<PlannedTurnResult> {
  let passes = 0;
  for (;;) {
    const before = planFor(deps);
    const outcome = await deps.turn(before ? passBudget(before, deps.tree()) : undefined);
    // The plan can be made during this very pass: the model's first call is plan_pages, and the
    // pages it left open are the run's problem from that moment, not from the next pass.
    const plan = planFor(deps) ?? before;
    if (!plan) return { outcome, passes };
    // A stop or a failure is not something another pass can fix.
    if (outcome.end === "cancelled" || outcome.end === "failed") return { outcome, passes };

    const tree = deps.tree();
    const now = syncPlan(deps.plan() ?? plan, tree);
    deps.setPlan(now);
    const verdict = passEnd(now, tree);
    if (verdict.end === "done") return { outcome, passes };
    if (verdict.end === "another-pass") {
      passes += 1;
      deps.setPlan({ ...now, passes: now.passes + 1 });
      // The reminder belongs to this turn, not to the conversation: it is never saved as a message.
      deps.wire.push({ role: "user", text: verdict.reminder });
      continue;
    }
    return { outcome: { ...outcome, end: "failed", error: verdict.message }, passes };
  }
}
