/**
 * A four-page run, driven by a scripted model, against whatever source tree this file sits in.
 *
 * The point is the loop and the tools, not the model: the script is the same lazy builder both
 * times. It makes the pages the brief asked for, fills Home, starts Features, and stops. What
 * differs between the two trees is what the product does about the pages it left open.
 *
 *   npx tsx scripts/four-page-run.mts            # the legacy contract: create_page, no plan
 *   npx tsx scripts/four-page-run.mts --planned  # the planned contract: plan_pages, gate, passes
 *
 * It prints one JSON summary and writes one HTML per page, so the pages can be screenshotted.
 */

import fs from "node:fs";
import path from "node:path";
import { renderHtml } from "../src/lib/render-html";
import { runWrite } from "../src/lib/agent/writeTools";
import { runTurn, type TurnCall } from "../src/lib/agent/turn";
import type { ToolContext } from "../src/lib/agent/tools";
import type { ForgeNode } from "../src/lib/ast/types";
import type { StreamEvent, WireMessage } from "../src/lib/agent/provider";

const planned = process.argv.includes("--planned");
const BRIEF = ["Home", "Features", "Pricing", "Contact"];
const OUT = process.env.OUT ?? `/tmp/four-page-${planned ? "after" : "before"}`;

/** A fresh project: one Home screen and nothing on it, the way a new project starts. */
function freshProject(): ForgeNode {
  return {
    id: "root",
    type: "Page",
    name: "Four page site",
    props: {},
    style: {},
    children: [
      {
        id: "home-screen",
        type: "Section",
        name: "Home",
        props: { view: "Home" },
        style: { display: "flex", flexDirection: "column", gap: "24px", padding: "48px 24px", width: "100%" },
        children: [],
      },
    ],
  };
}

let ast = freshProject();
/** Every screen name in the tree, deduped, the way the product counts them. */
const screens = () => {
  const names: string[] = [];
  for (const c of ast.children) {
    const view = typeof c.props.view === "string" ? c.props.view : "";
    for (const part of view.split("|")) {
      const name = part.trim();
      // Exact names, like the product's screens(): "pricing" and "Pricing" are two screens there.
      if (name && !names.includes(name)) names.push(name);
    }
  }
  return names;
};

/** The rule the product promises: a page with two sections and eight blocks is a page. */
function pageCount(name: string): { sections: number; blocks: number } {
  const on = ast.children.filter((c) => String(c.props.view ?? "").toLowerCase() === name.toLowerCase() && c.children.length > 0);
  const count = (n: ForgeNode): number => n.children.reduce((total, c) => total + 1 + count(c), 0);
  return { sections: on.length, blocks: on.reduce((total, c) => total + 1 + count(c), 0) };
}
const filled = (name: string) => {
  const s = pageCount(name);
  return s.sections >= 2 && s.blocks >= 8;
};

let revision = 1;
let planRef: { pages: { name: string; status: string }[]; target: string | null; stepsOnTarget: number; passes: number } | undefined;
/** The plan module exists only on the planned tree, so it is loaded only there. */
const planMod = planned ? await import("../src/lib/agent/plan") : null;
const ctx = (): ToolContext => ({
  projects: [{ id: "p", name: "Four page site", ast }],
  activeProject: { id: "p", name: "Four page site", ast },
  page: "Home",
  selection: [],
  revision,
  commit: (_label, change) => {
    const next = change(ast);
    if ("error" in next) return { ok: false as const, error: next.error };
    ast = next;
    revision += 1;
    return { ok: true as const };
  },
  newProject: () => ({ ok: false as const, error: "one project per run" }),
  select: () => undefined,
  ...(planRef ? { plan: planRef } : {}),
});

const calls: string[] = [];
let n = 0;
const call = (name: string, input: unknown): TurnCall => {
  n += 1;
  calls.push(name);
  return { id: `c${n}`, name, input };
};

/** What each page is made of, so the four pages are four different pages and not one page four times. */
const SECTION_PLAN: Record<string, string[]> = {
  Home: ["sec-hero", "sec-features", "sec-footer"],
  Features: ["sec-navbar", "sec-features", "sec-cta"],
  Pricing: ["sec-navbar", "sec-pricing", "sec-faq"],
  Contact: ["sec-navbar", "sec-contact", "sec-faq"],
};

/**
 * The scripted model. It is lazy on purpose: it builds the first page properly, starts the second,
 * and stops. It only carries on when the product tells it the run is not finished.
 */
function nextStep(wire: WireMessage[]): TurnCall[] {
  const reminded = wire.some((m) => m.role === "user" && m.text.includes("The run is not finished"));
  const have = screens();
  if (!have.length || (have.length === 1 && have[0] === "Home")) {
    return planned
      ? [call("plan_pages", { pages: BRIEF })]
      : [call("create_page", { name: "features" }), call("create_page", { name: "pricing" }), call("create_page", { name: "contact" })];
  }
  if (pageCount("Home").sections < 3) {
    const preset = SECTION_PLAN.Home[pageCount("Home").sections] ?? "sec-cta";
    return [call("add_section", { preset, view: "Home" })];
  }
  if (!reminded) {
    // The model thinks it is nearly done: one section on the next page, then it stops.
    if (pageCount("Features").sections === 0) return [call("add_section", { preset: "sec-hero", view: "Features" })];
    if (!planned) {
      // The old contract: more screens, in the other case, because nothing told it not to.
      if (!screens().includes("Pricing")) return [call("create_page", { name: "Pricing" })];
      if (!screens().includes("Contact")) return [call("create_page", { name: "Contact" })];
      if (!screens().includes("Features")) return [call("create_page", { name: "Features" })];
    }
    return [];
  }
  const page = BRIEF.find((p) => pageCount(p).sections < 3);
  if (!page) return [];
  const preset = SECTION_PLAN[page][pageCount(page).sections] ?? "sec-cta";
  return [call("add_section", { preset, view: page })];
}

const wire: WireMessage[] = [{ role: "user", text: "Build me a four page site: Home, Features, Pricing and Contact." }];
let steps = 0;

const turn = (maxSteps?: number) =>
  runTurn({
    signal: new AbortController().signal,
    wire,
    stream: async (_messages, _signal, emit) => {
      steps += 1;
      const calls = nextStep(wire);
      for (const c of calls) emit({ type: "tool-start", call: c } as StreamEvent);
    },
    onStreamEvent: () => {},
    execute: (c) => {
      const result = runWrite(c.name, (c.input ?? {}) as Record<string, unknown>, ctx());
      if (c.name === "plan_pages" && result.ok && planMod) {
        planRef = planMod.startPlan((result.result as { pages: string[] }).pages);
      } else if (planRef && planMod) {
        const now = ctx().activeProject.ast;
        planRef = c.name === "plan_pages" ? planMod.syncPlan(planRef as never, now) : planMod.afterStep(planRef as never, now);
      }
      return result;
    },
    onCallSettled: () => {},
    onRetryWait: () => {},
    lastEventAt: () => Date.now(),
    touch: () => {},
    ...(maxSteps ? { maxSteps } : {}),
  });

// The planned run also records its plan from the tool's answer, the way the pane does.
let outcome: Awaited<ReturnType<typeof runTurn>>;
let passes = 0;
if (planned) {
  const { runWithPlan } = await import("../src/lib/agent/run");
  const planPages = () => {
    if (!planRef && planMod) {
      const made = wire.flatMap((m) => (m.role === "assistant" ? (m.toolCalls ?? []) : [])).find((c) => c.name === "plan_pages");
      if (made) planRef = planMod.startPlan((JSON.parse(made.arguments) as { pages: string[] }).pages);
    }
    return planRef as never;
  };
  const result = await runWithPlan({
    plan: planPages,
    setPlan: (p) => {
      planRef = p;
    },
    tree: () => ast,
    screens: () => screens(),
    wire,
    turn,
  });
  outcome = result.outcome;
  passes = result.passes;
} else {
  // The old contract has no gate, so the only thing that moves the run on is the person saying
  // "continue" after the pane says it stopped. That is exactly what the real harness did, 8 times.
  for (let i = 0; i < 8; i++) {
    outcome = await turn();
    if (outcome.end !== "ceiling") break;
    wire.push({ role: "user", text: "continue" });
    passes += 1;
  }
  outcome ??= { end: "failed", stepsRun: 0, toolFailures: 0, error: "no pass ran" };
}

const summary = {
  mode: planned ? "planned" : "legacy",
  outcome: outcome.end,
  error: outcome.error ?? null,
  passes: passes + 1,
  toolCalls: calls.length,
  screens: screens(),
  screenCount: screens().length,
  pages: BRIEF.map((p) => ({ page: p, ...pageCount(p), filled: filled(p) })),
};

fs.mkdirSync(OUT, { recursive: true });
for (const page of screens()) {
  fs.writeFileSync(path.join(OUT, `${page}.html`), renderHtml(ast, `Four page site · ${page}`, page));
}
fs.writeFileSync(path.join(OUT, "document.json"), JSON.stringify({ ast, summary }, null, 2));
console.log(JSON.stringify(summary, null, 2));
