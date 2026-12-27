import assert from "node:assert/strict";
import {
  assignInitialOrderKeys,
  generateKeyBetween,
  generateNKeysBetween,
  sortByOrderKey,
} from "../src/lib/editor/fractionalOrder.ts";
import {
  isolateImportedStylesheet,
  toLogicalCssProperties,
  wrapInCascadeLayer,
} from "../src/lib/editor/styleIsolation.ts";
import { buildReferencePack } from "../src/lib/agent/referenceToBuild.ts";
import { AgentRunBudget } from "../src/lib/agent/runBudget.ts";
import {
  createGhostCursorState,
  emitGhostCursorEvent,
  resetGhostCursor,
} from "../src/lib/agent/ghostCursorState.ts";

// 1. Fractional indexing
{
  const first = generateKeyBetween(null, null);
  const beforeFirst = generateKeyBetween(null, first);
  const afterFirst = generateKeyBetween(first, null);
  const between = generateKeyBetween(first, afterFirst);

  assert.ok(beforeFirst < first, "beforeFirst must sort before first");
  assert.ok(first < between, "first must sort before between");
  assert.ok(between < afterFirst, "between must sort before afterFirst");

  const batch = generateNKeysBetween(null, null, 12);
  assert.equal(batch.length, 12);
  for (let i = 1; i < batch.length; i++) {
    assert.ok(batch[i - 1] < batch[i], `keys must be strictly increasing at index ${i}`);
  }

  const items = [{ id: "hero" }, { id: "features" }, { id: "footer" }];
  const keys = assignInitialOrderKeys(items);
  keys.footer = generateKeyBetween(keys.hero, keys.features);
  const sorted = sortByOrderKey(items, keys);
  assert.deepEqual(
    sorted.map((x) => x.id),
    ["hero", "footer", "features"],
  );
  assert.throws(() => generateKeyBetween("b", "a"));
}

// 2. CSS isolation & RTL logical conversion
{
  const converted = toLogicalCssProperties(
    ".card { margin-left: 12px; padding-right: 8px; text-align: left; }",
  );
  assert.match(converted, /margin-inline-start:\s*12px/);
  assert.match(converted, /padding-inline-end:\s*8px/);
  assert.match(converted, /text-align:\s*start/);

  const layered = wrapInCascadeLayer(".btn { color: red; }", "My Project!");
  assert.match(layered, /^@layer my-project \{/);

  const isolated = isolateImportedStylesheet(".x { padding-left: 4px; }", "site_A");
  assert.match(isolated, /@layer sdex-src-site_a/);
  assert.match(isolated, /padding-inline-start:\s*4px/);
}

// 3. Reference-to-Build pack
{
  const pack = buildReferencePack(
    "Create a matching pricing section",
    [
      {
        slotId: "s1",
        sourceProjectId: "p1",
        sourceProjectName: "Site Alpha",
        nodeId: "node-pricing",
        label: "Pricing Grid",
        kind: "section",
        tokens: { radius: "16px", accent: "#38bdf8" },
        ariaSnippet: "- region \"Pricing\"\n  - button \"Start\"",
      },
    ],
  );
  assert.equal(pack.slotCount, 1);
  assert.equal(pack.truncated, false);
  assert.match(pack.promptBlock, /Site Alpha/);
  assert.match(pack.promptBlock, /radius=16px/);
}

// 4. Agent run budget & interrupts
{
  const budget = new AgentRunBudget({ maxSteps: 2, maxTokens: 100, maxDurationMs: 10_000 });
  assert.equal(budget.checkBeforeStep(20).allowed, true);
  budget.recordStep(40);
  budget.pause("Wait for approval");
  assert.equal(budget.checkBeforeStep(10).allowed, false);
  budget.resume();
  assert.equal(budget.checkBeforeStep(10).allowed, true);
  budget.recordStep(30);
  assert.equal(budget.checkBeforeStep(10).allowed, false);
  assert.equal(budget.snapshot().status, "budget_exceeded");

  const cancellable = new AgentRunBudget();
  cancellable.cancel("User pressed Stop");
  assert.equal(cancellable.signal.aborted, true);
  assert.equal(cancellable.checkBeforeStep().allowed, false);
}

// 5. Ghost cursor state machine
{
  let cursor = createGhostCursorState(2);
  assert.equal(cursor.visible, false);
  cursor = emitGhostCursorEvent(cursor, {
    toolName: "insert_section",
    label: "Moving Hero",
    phase: "moving",
    tier: "safe",
    target: { projectId: "p1", nodeId: "hero" },
  });
  cursor = emitGhostCursorEvent(cursor, {
    toolName: "insert_section",
    label: "Inserted Hero",
    phase: "done",
    target: { projectId: "p1", nodeId: "hero" },
  });
  cursor = emitGhostCursorEvent(cursor, {
    toolName: "update_style",
    label: "Updated Spacing",
    phase: "acting",
    target: { projectId: "p1", nodeId: "hero" },
  });
  assert.equal(cursor.visible, true);
  assert.equal(cursor.trail.length, 2, "trail must obey maxTrail cap");
  cursor = resetGhostCursor(cursor);
  assert.equal(cursor.visible, false);
  assert.equal(cursor.phase, "idle");
}

console.log("foundation-modules.test.mts: all checks passed");
