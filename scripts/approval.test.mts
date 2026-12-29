/**
 * The approval gate for a destructive agent write.
 *
 * The turn loop waits, the card answers, and a refusal has to come back as a refusal rather than a
 * change that quietly went through. All of that is one small module, so it is checked here rather
 * than by watching a card on screen.
 */

import assert from "node:assert/strict";
import { currentApproval, requestApproval, settleApproval, subscribeApproval, cancelApprovals, toolTier } from "../src/lib/agent/approval";
import { createPermissionPolicyState, evaluateToolPermission } from "../src/lib/agent/permissionPolicy";

let passed = 0;
const t = async (name: string, fn: () => Promise<void>) => {
  await fn();
  passed += 1;
  console.log("ok  ", name);
};

const destructive = () => evaluateToolPermission(createPermissionPolicyState(), "delete_elements", "destructive");

await t("a request is on screen while it waits, and the answer settles it", async () => {
  const seen: (string | null)[] = [];
  const off = subscribeApproval((request) => seen.push(request ? request.toolName : null));
  const waiting = requestApproval({ toolName: "delete_elements", decision: destructive(), summary: "removes 2 blocks" });
  assert.equal(currentApproval()?.toolName, "delete_elements", "the card has something to draw");
  settleApproval(currentApproval()!.id, true);
  assert.equal(await waiting, true, "the answer reaches the loop");
  assert.equal(currentApproval(), null, "the card comes down");
  assert.deepEqual(seen, [null, "delete_elements", null], "subscribers saw it arrive and leave");
  off();
});

await t("a refusal is an answer, not a silence", async () => {
  const waiting = requestApproval({ toolName: "delete_elements", decision: destructive() });
  settleApproval(currentApproval()!.id, false);
  assert.equal(await waiting, false);
});

await t("a stop ends a wait that nobody will answer", async () => {
  const waiting = requestApproval({ toolName: "delete_elements", decision: destructive() });
  cancelApprovals();
  assert.equal(await waiting, false, "a cancelled turn must not leave the loop hanging");
  assert.equal(currentApproval(), null);
});

await t("answering twice changes nothing", async () => {
  const waiting = requestApproval({ toolName: "delete_elements", decision: destructive() });
  const id = currentApproval()!.id;
  settleApproval(id, true);
  settleApproval(id, false);
  assert.equal(await waiting, true, "the first answer stands");
});

await t("only deletes ask; other writes keep today's flow", () => {
  assert.equal(toolTier("delete_elements"), "destructive");
  assert.equal(toolTier("delete_page"), "destructive");
  assert.equal(toolTier("set_style"), "risky");
});

console.log(`\n${passed} checks passed`);
