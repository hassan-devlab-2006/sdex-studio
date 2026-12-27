/**
 * Structural Before/After diff for agent actions using scoped ARIA snapshots.
 *
 * Gives users a fast, plain-English/Arabic summary of what changed on the canvas
 * after an agent step without forcing them to inspect raw HTML or AST JSON.
 */

import type { VisionObservation } from "./ariaVision";

export interface AriaStructuralDiff {
  readonly scopeLabel: string;
  readonly changed: boolean;
  readonly added: readonly string[];
  readonly removed: readonly string[];
  readonly summary: string;
}

function toLineCounts(yaml: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const rawLine of yaml.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    counts.set(line, (counts.get(line) ?? 0) + 1);
  }
  return counts;
}

/**
 * Computes a deterministic line-multiset diff between two ARIA snapshots.
 */
export function diffAriaSnapshots(
  before: VisionObservation,
  after: VisionObservation,
  maxItems = 25,
): AriaStructuralDiff {
  if (before.hash === after.hash) {
    return {
      scopeLabel: after.scopeLabel,
      changed: false,
      added: [],
      removed: [],
      summary: "No structural changes detected.",
    };
  }

  const prevCounts = toLineCounts(before.ariaYaml);
  const nextCounts = toLineCounts(after.ariaYaml);
  const added: string[] = [];
  const removed: string[] = [];

  for (const [line, nextCount] of nextCounts) {
    const prevCount = prevCounts.get(line) ?? 0;
    const diff = nextCount - prevCount;
    for (let i = 0; i < diff && added.length < maxItems; i++) {
      added.push(line);
    }
  }

  for (const [line, prevCount] of prevCounts) {
    const nextCount = nextCounts.get(line) ?? 0;
    const diff = prevCount - nextCount;
    for (let i = 0; i < diff && removed.length < maxItems; i++) {
      removed.push(line);
    }
  }

  const changed = added.length > 0 || removed.length > 0 || before.hash !== after.hash;
  const summary = changed
    ? `Added ${added.length} node(s), removed ${removed.length} node(s) in "${after.scopeLabel}".`
    : "No structural changes detected.";

  return {
    scopeLabel: after.scopeLabel,
    changed,
    added,
    removed,
    summary,
  };
}
