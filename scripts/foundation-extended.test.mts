import assert from "node:assert/strict";
import { assignInitialOrderKeys, sortByOrderKey } from "../src/lib/editor/fractionalOrder.ts";
import { moveItemDown, moveItemUp } from "../src/lib/editor/keyboardReorder.ts";
import {
  cloneSubtreeWithUniqueIds,
  collectNodeIds,
  countNodesIterative,
} from "../src/lib/editor/nodeGuard.ts";
import { diffAriaSnapshots } from "../src/lib/agent/visualDiff.ts";
import {
  allowToolForSession,
  createPermissionPolicyState,
  denyTool,
  evaluateToolPermission,
  evaluateToolPermissionWithOneTimeApproval,
  OneTimeApprovalGate,
} from "../src/lib/agent/permissionPolicy.ts";
import { AgentRunBudget } from "../src/lib/agent/runBudget.ts";
import { UnifiedToolRegistry } from "../src/lib/agent/toolRegistry.ts";
import { createGhostCursorState } from "../src/lib/agent/ghostCursorState.ts";
import { createMcpAdapter } from "../src/lib/agent/mcpAdapter.ts";

// 1. Keyboard reordering
{
  const items = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const keys = assignInitialOrderKeys(items);
  const up = moveItemUp(items, keys, "c");
  assert.ok(up !== null);
  keys.c = up.nextKey;
  assert.deepEqual(sortByOrderKey(items, keys).map((x) => x.id), ["a", "c", "b"]);

  const down = moveItemDown(items, keys, "a");
  assert.ok(down !== null);
  keys.a = down.nextKey;
  assert.deepEqual(sortByOrderKey(items, keys).map((x) => x.id), ["c", "a", "b"]);
}

// 2. Subtree cloning & unique ID remapping
{
  const tree = {
    id: "hero",
    type: "section",
    children: [
      { id: "title", type: "text" },
      { id: "cta", type: "button" },
    ],
  };
  assert.equal(countNodesIterative(tree), 3);
  const existing = collectNodeIds(tree);
  const cloned = cloneSubtreeWithUniqueIds(tree, existing, { idPrefix: "copy" });
  assert.equal(cloned.nodeCount, 3);
  assert.notEqual(cloned.node.id, "hero");
  for (const newId of Object.values(cloned.idMap)) {
    assert.equal(existing.has(newId), false, `cloned id ${newId} must not collide`);
  }
}

// 3. Visual ARIA diff
{
  const before = {
    scopeLabel: "main",
    ariaYaml: "- region \"Hero\"\n  - button \"Old\"",
    hash: "00000001",
    nodeCount: 2,
    truncated: false,
    timestamp: 1,
  };
  const after = {
    scopeLabel: "main",
    ariaYaml: "- region \"Hero\"\n  - button \"New\"",
    hash: "00000002",
    nodeCount: 2,
    truncated: false,
    timestamp: 2,
  };
  const diff = diffAriaSnapshots(before, after);
  assert.equal(diff.changed, true);
  assert.deepEqual(diff.added, ["- button \"New\""]);
  assert.deepEqual(diff.removed, ["- button \"Old\""]);
}

// 4. Permission policy & MCP adapter
{
  let policy = createPermissionPolicyState();
  assert.equal(evaluateToolPermission(policy, "read_canvas", "safe").outcome, "allow");
  assert.equal(evaluateToolPermission(policy, "swap_theme", "risky").outcome, "prompt");
  assert.equal(evaluateToolPermission(policy, "delete_project", "destructive").outcome, "prompt");

  const oneTimeGate = new OneTimeApprovalGate();
  oneTimeGate.approve("delete_project");
  assert.equal(
    evaluateToolPermissionWithOneTimeApproval(policy, oneTimeGate, "delete_project", "destructive").outcome,
    "allow",
  );
  assert.equal(
    evaluateToolPermissionWithOneTimeApproval(policy, oneTimeGate, "delete_project", "destructive").outcome,
    "prompt",
    "a one-time approval must not authorize a second invocation",
  );

  policy = allowToolForSession(policy, "swap_theme");
  assert.equal(evaluateToolPermission(policy, "swap_theme", "risky").outcome, "allow");
  policy = denyTool(policy, "swap_theme");
  assert.equal(evaluateToolPermission(policy, "swap_theme", "risky").outcome, "deny");

  const deniedOnceGate = new OneTimeApprovalGate();
  deniedOnceGate.approve("swap_theme");
  assert.equal(
    evaluateToolPermissionWithOneTimeApproval(policy, deniedOnceGate, "swap_theme", "risky").outcome,
    "deny",
    "a one-time approval must not override an explicit denial",
  );

  const registry = new UnifiedToolRegistry();
  registry.register({
    name: "ping",
    description: "Health ping",
    tier: "safe",
    estimatedTokens: 5,
    async execute(input: { msg: string }) {
      return { reply: input.msg };
    },
  });
  registry.register({
    name: "wipe_all",
    description: "Delete everything",
    tier: "destructive",
    async execute() {
      return { deleted: true };
    },
  });

  const adapter = createMcpAdapter(registry);
  const budget = new AgentRunBudget({ maxSteps: 5, maxTokens: 100 });
  const cursorState = createGhostCursorState();

  const okRes = await adapter.callTool<{ reply: string }>(
    { name: "ping", arguments: { msg: "hi" }, projectId: "p1" },
    { budget, policy, cursorState },
  );
  assert.equal(okRes.status, "ok");
  assert.equal(okRes.output?.reply, "hi");
  assert.equal(okRes.nextCursorState.phase, "done");

  const approvalRes = await adapter.callTool(
    { name: "wipe_all", arguments: {}, projectId: "p1" },
    { budget, policy, cursorState: okRes.nextCursorState },
  );
  assert.equal(approvalRes.status, "needs_approval");
  assert.equal(approvalRes.nextCursorState.phase, "hovering");
}

console.log("foundation-extended.test.mts: all checks passed");
