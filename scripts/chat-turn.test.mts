/**
 * The chat's turn loop, without a browser.
 *
 * The loop used to live inside a 40 KB component, so the only way to see whether a turn runs a tool,
 * records it and ends properly was to drive the real pane. It is now lib/agent/session, and this
 * drives it with a stand-in provider: one tool call, its result, then the model's answer.
 */

import assert from "node:assert/strict";
import { runChatTurn, type ChatTurnDeps, type RunState } from "../src/lib/agent/session";
import { providerRegistry, type ChatTurn, type ModelProvider, type StreamEvent, type ToolCall } from "../src/lib/agent/provider";
import type { ForgeNode, ForgeProject } from "../src/lib/ast/types";

(globalThis as unknown as { window: unknown }).window = { innerWidth: 1280, innerHeight: 800 };

let passed = 0;
const t = async (name: string, fn: () => Promise<void>) => {
  await fn();
  passed += 1;
  console.log("ok  ", name);
};

const leaf = (id: string, text: string): ForgeNode => ({ id, type: "Text", name: id, props: { text }, style: {}, children: [] });
const project = (): ForgeProject => ({
  id: "p1",
  name: "Site A",
  ast: { id: "root", type: "Page", name: "Home", props: {}, style: {}, children: [leaf("n1", "Hero title")] },
});

/** A model that follows a script: one pass of events per call. */
function scriptedProvider(script: StreamEvent[][]): ModelProvider & { calls: number } {
  const provider = {
    id: "test",
    label: "Test",
    model: "test-1",
    calls: 0,
    async stream(_request: unknown, onEvent: (event: StreamEvent) => void) {
      const events = script[Math.min(provider.calls, script.length - 1)] ?? [];
      provider.calls += 1;
      for (const event of events) onEvent(event);
    },
  };
  return provider;
}

/** The pane's own state, faked: turns in a list, patches applied to them. */
function harness(provider: ModelProvider | null) {
  let turns: ChatTurn[] = [];
  const run: { current: RunState } = { current: { pages: [], sections: [] } };
  const busy: boolean[] = [];
  const deps: ChatTurnDeps = {
    text: "How many blocks are on the page?",
    turns: [],
    setTurns: (next) => {
      turns = next;
    },
    patchTurn: (id, patch) => {
      turns = turns.map((turn) => (turn.id === id ? patch(turn) : turn));
    },
    patchTool: (turnId, callId, patch) => {
      turns = turns.map((turn) =>
        turn.id === turnId ? { ...turn, tools: (turn.tools ?? []).map((call: ToolCall) => (call.id === callId ? patch(call) : call)) } : turn,
      );
    },
    queueText: (id, delta) => {
      turns = turns.map((turn) => (turn.id === id ? { ...turn, text: turn.text + delta } : turn));
    },
    flushText: () => {},
    run,
    provider,
    eyes: false,
    captureWindow: async () => null,
    context: { projectId: "p1", projectName: "Site A", page: "Home" },
    selection: [],
    describeNodes: () => [],
    contextRef: {
      current: () => ({
        projects: [project()],
        activeProject: project(),
        page: "Home",
        selection: [],
        revision: 1,
        commit: () => ({ ok: true as const }),
        newProject: () => ({ ok: false as const, error: "not in this test" }),
        select: () => {},
      }),
    },
    toolContext: () => deps.contextRef.current(),
    lightUp: () => {},
    postReport: () => Promise.resolve(),
    abortRef: { current: null },
    liveTurnRef: { current: null },
    lastEventRef: { current: Date.now() },
    setBusy: (value) => busy.push(value),
  };
  return { deps, turns: () => turns, busy };
}

await t("a turn runs the tool the model asked for and ends when the model stops", async () => {
  const provider = scriptedProvider([
    [
      { type: "text", delta: "Let me look." },
      { type: "tool-start", call: { id: "c1", name: "inspect_page", input: {} } },
      { type: "done" },
    ],
    [{ type: "text", delta: "There is one block." }, { type: "done" }],
  ]);
  providerRegistry.set(provider);
  const h = harness(provider);
  await runChatTurn(h.deps);

  const reply = h.turns()[1]!;
  assert.equal(reply.role, "assistant");
  assert.equal(reply.streaming, false, "the turn ended");
  assert.match(reply.text, /Let me look\./, "text before the call is kept");
  assert.match(reply.text, /There is one block\./, "the answer after the tool is kept");
  assert.equal(reply.tools?.length, 1, "the call is on the turn");
  assert.equal(reply.tools![0]!.name, "inspect_page");
  assert.equal(reply.tools![0]!.state, "done", "the tool actually ran");
  assert.ok(reply.events && reply.events.some((event: { type: string }) => event.type === "tool.result"), "the run recorded the result");
  assert.deepEqual(h.busy, [true, false], "busy while it ran, not busy after");
});

await t("with no model connected the message stays and the turn says why", async () => {
  providerRegistry.set(null);
  const h = harness(null);
  await runChatTurn(h.deps);
  const reply = h.turns()[1]!;
  assert.equal(reply.streaming, false);
  assert.match(reply.error ?? "", /No model is connected/);
  assert.deepEqual(h.busy, [], "nothing was busy: there was nothing to send to");
});

await t("an error from the provider ends the turn with that message", async () => {
  const provider = scriptedProvider([[{ type: "error", message: "the provider said no" }, { type: "done" }]]);
  providerRegistry.set(provider);
  const h = harness(provider);
  await runChatTurn(h.deps);
  const reply = h.turns()[1]!;
  assert.equal(reply.streaming, false);
  assert.match(reply.error ?? "", /the provider said no/);
});

console.log(`\n${passed} checks passed`);
