"use client";

/**
 * A render counter, not a profiler.
 *
 * It answers one question, which is the one that decides whether an edit feels cheap: for a single
 * keystroke, how many times did each component render? React's own profiler answers it too, but only
 * with devtools attached to a machine that can build this app; this answers it in the app the person
 * is already running, and it costs one Map write when it is switched on.
 *
 * Off unless asked for: `?perf=1` in the URL, or `localStorage["sdex.perf"] = "1"`.
 */

const counts = new Map<string, number>();
const since = new Map<string, number>();

function enabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (new URLSearchParams(window.location.search).has("perf")) return true;
    return window.localStorage.getItem("sdex.perf") === "1";
  } catch {
    return false;
  }
}

let on: boolean | null = null;
export function perfOn(): boolean {
  if (on === null) on = enabled();
  return on;
}

/** Called at the top of a component body. A no-op unless the counter is on. */
export function countRender(name: string): void {
  if (on === null) on = enabled();
  if (!on) return;
  counts.set(name, (counts.get(name) ?? 0) + 1);
  since.set(name, Date.now());
}

export type RenderRow = { name: string; renders: number; lastAt: number };

export function renderRows(): RenderRow[] {
  return [...counts.entries()]
    .map(([name, renders]) => ({ name, renders, lastAt: since.get(name) ?? 0 }))
    .sort((a, b) => b.renders - a.renders);
}

export function resetRenders(): void {
  counts.clear();
  since.clear();
}

// Readable from the console or from a driver script: window.__forgeRenders.snapshot().
if (typeof window !== "undefined") {
  (window as Window & { __forgeRenders?: unknown }).__forgeRenders = {
    snapshot: () => Object.fromEntries(counts),
    rows: renderRows,
    reset: resetRenders,
    on: perfOn,
  };
}
