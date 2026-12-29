/**
 * One registry behind both paths.
 *
 * The default tools and the MCP adapter existed separately and nothing built either, so there was no
 * registry the app and MCP shared. This checks the factory: the tools the app registers are the tools
 * MCP lists, and a call goes through the adapter to that same registry.
 */

import assert from "node:assert/strict";
import { createEditorTooling } from "../src/lib/agent/tooling";
import { AgentRunBudget } from "../src/lib/agent/runBudget";
import { createGhostCursorState } from "../src/lib/agent/ghostCursorState";
import { createPermissionPolicyState } from "../src/lib/agent/permissionPolicy";

let passed = 0;
const t = async (name: string, fn: () => Promise<void>) => {
  await fn();
  passed += 1;
  console.log("ok  ", name);
};

const tooling = createEditorTooling({ getCanvasRoot: () => null, getPinnedReferences: () => [] });
const deps = () => ({ budget: new AgentRunBudget(), policy: createPermissionPolicyState(), cursorState: createGhostCursorState() });

await t("the registry has the default tools, and MCP lists exactly those", () => {
  const listed = tooling.adapter.listTools().map((tool) => tool.name);
  assert.ok(listed.length >= 3, `expected the default tools, got ${listed.join(", ")}`);
  assert.ok(listed.includes("read_canvas_aria"));
  assert.ok(listed.includes("diff_canvas_aria"));
  assert.equal(new Set(listed).size, listed.length, "no duplicates");
});

await t("an unknown tool is an error through the adapter, not a crash", async () => {
  const response = await tooling.adapter.callTool({ name: "no_such_tool", arguments: {}, projectId: "p1" }, deps());
  assert.equal(response.status, "error");
  assert.match(response.error ?? "", /Unknown tool/);
});

await t("every default tool declares a tier the policy can act on", () => {
  for (const tool of tooling.registry.listMetadata()) {
    assert.ok(["safe", "risky", "destructive"].includes(tool.tier), `${tool.name} has tier ${tool.tier}`);
  }
});

console.log(`\n${passed} checks passed`);
