/**
 * The pure parts of phase 2, checked without a browser, a provider or a key.
 *
 * Three of these decide something a person would notice: which address a key may be posted to, how
 * much of a run's history is re-sent on every step, and whether a resize writes a real size or a
 * string the browser will silently ignore.
 */

import assert from "node:assert/strict";
import { normalizeBaseUrl } from "../src/lib/server/baseUrl";
import { KEEP_TOOL_RESULTS, TRIMMED_ANSWER, historyChars, trimToolHistory, type HistoryTurn } from "../src/lib/agent/history";
import { reorderArray } from "../src/lib/editor/keyboardReorder";
import { runWrite } from "../src/lib/agent/writeTools";
import { findNode } from "../src/lib/ast/ops";
import type { ForgeNode, ForgeProject } from "../src/lib/ast/types";
import type { ToolContext } from "../src/lib/agent/tools";

let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed += 1;
  console.log("ok  ", name);
};

// ---- the address a key may go to ----

t("https anywhere is accepted and its trailing slash goes", () => {
  assert.equal(normalizeBaseUrl("https://api.example.com/v1/"), "https://api.example.com/v1");
  assert.equal(normalizeBaseUrl("  https://api.example.com/v1  "), "https://api.example.com/v1");
});

t("plain http only for this machine", () => {
  assert.equal(normalizeBaseUrl("http://localhost:11434/v1"), "http://localhost:11434/v1");
  assert.equal(normalizeBaseUrl("http://127.0.0.1:1234/v1"), "http://127.0.0.1:1234/v1");
  assert.equal(normalizeBaseUrl("http://api.example.com/v1"), null, "a key must never cross a network in clear");
});

t("junk and other schemes are refused", () => {
  assert.equal(normalizeBaseUrl("ftp://example.com"), null);
  assert.equal(normalizeBaseUrl("localhost:11434"), null);
  assert.equal(normalizeBaseUrl(""), null);
  assert.equal(normalizeBaseUrl(42), null);
});

// ---- what a run re-sends ----

const toolTurn = (id: string, size: number): HistoryTurn => ({ role: "tool", toolCallId: id, text: `{"id":"${id}","pad":"${"x".repeat(size)}"}` });
const run: HistoryTurn[] = [
  { role: "user", text: "build the page" },
  { role: "assistant", text: "", toolCalls: [{ id: "a", name: "inspect_page", arguments: "{}" }] },
  ...Array.from({ length: 8 }, (_, i) => toolTurn(`call-${i}`, 900)),
  { role: "user", text: "and the footer" },
];

t("the newest answers are sent whole, the older ones are stubbed", () => {
  const trimmed = trimToolHistory(run);
  const answers = trimmed.filter((turn) => turn.role === "tool");
  assert.equal(answers.length, 8, "every call still has an answer, which Gemini requires");
  const whole = answers.filter((turn) => turn.text !== TRIMMED_ANSWER);
  assert.equal(whole.length, KEEP_TOOL_RESULTS);
  assert.equal(whole[whole.length - 1]!.text, answers[answers.length - 1]!.text, "the last answer is untouched");
});

t("trimming is the biggest token saving in a long run", () => {
  const before = historyChars(run);
  const after = historyChars(trimToolHistory(run));
  assert.ok(after < before * 0.6, `expected a large cut, got ${before} -> ${after}`);
});

t("nothing else in the conversation is touched", () => {
  const trimmed = trimToolHistory(run);
  assert.deepEqual(trimmed.filter((turn) => turn.role !== "tool"), run.filter((turn) => turn.role !== "tool"));
});

t("a short run is sent as it is", () => {
  const short = run.slice(0, 3);
  assert.deepEqual(trimToolHistory(short), short);
});

// ---- the keyboard move ----

t("a block moves one place and the list is not mutated", () => {
  const items = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.deepEqual(reorderArray(items, 0, 1)?.map((x) => x.id), ["b", "a", "c"]);
  assert.deepEqual(reorderArray(items, 2, -1)?.map((x) => x.id), ["a", "c", "b"]);
  assert.deepEqual(items.map((x) => x.id), ["a", "b", "c"]);
});

t("the edges do nothing instead of wrapping", () => {
  const items = [{ id: "a" }, { id: "b" }];
  assert.equal(reorderArray(items, 0, -1), null);
  assert.equal(reorderArray(items, 1, 1), null);
  assert.equal(reorderArray(items, -1, 1), null);
});

// ---- the resize tool ----

const leaf: ForgeNode = { id: "n1", type: "Box", name: "Card", props: {}, style: {}, children: [] };
const ast: ForgeNode = { id: "root", type: "Page", name: "Home", props: { view0: "Home" }, style: {}, children: [leaf] };
const project = { id: "p1", name: "Site", ast } as unknown as ForgeProject;

function harness() {
  const applied: ForgeNode[] = [];
  const ctx: ToolContext = {
    projects: [project],
    activeProject: project,
    page: "Home",
    selection: [],
    revision: 0,
    commit: (_label, change) => {
      const next = change(ctx.activeProject.ast);
      if ("error" in next) return { ok: false, error: next.error };
      applied.push(next);
      ctx.activeProject = { ...ctx.activeProject, ast: next };
      return { ok: true };
    },
    newProject: () => ({ ok: false, error: "not in this test" }),
    select: () => {},
  };
  return { ctx, applied };
}

t("a resize writes the size and nothing else", () => {
  const { ctx, applied } = harness();
  const result = runWrite("set_layout", { node_id: "n1", width: "320px", height: 480 }, ctx);
  assert.equal(result.ok, true);
  assert.equal(applied.length, 1, "one call is one commit");
  const changed = findNode(ctx.activeProject.ast, "n1")!;
  assert.equal(changed.style.width, "320px");
  assert.equal(changed.style.height, "480px", "a number is taken as pixels");
});

t("a value that is not a size is refused and named, not written", () => {
  const { ctx, applied } = harness();
  const result = runWrite("set_layout", { node_id: "n1", width: "url(javascript:alert(1))" }, ctx);
  assert.equal(result.ok, false);
  assert.match(String((result as unknown as { error: string }).error), /not a size/);
  assert.equal(applied.length, 0);
});

t("a partly bad call still writes the part that is a size", () => {
  const { ctx } = harness();
  const result = runWrite("set_layout", { node_id: "n1", width: "50%", gap: "wide" }, ctx);
  assert.equal(result.ok, true);
  assert.equal(findNode(ctx.activeProject.ast, "n1")!.style.width, "50%");
  assert.equal(findNode(ctx.activeProject.ast, "n1")!.style.gap, undefined);
  assert.deepEqual((result as unknown as { result: { refused: string[] } }).result.refused, ['gap "wide"']);
});

t("grow takes the free space or gives it back", () => {
  const { ctx } = harness();
  runWrite("set_layout", { node_id: "n1", grow: true }, ctx);
  assert.equal(findNode(ctx.activeProject.ast, "n1")!.style.flexGrow, "1");
  runWrite("set_layout", { node_id: "n1", grow: false }, ctx);
  assert.equal(findNode(ctx.activeProject.ast, "n1")!.style.flexGrow, "0");
});

t("a resize on a block that is not there says so", () => {
  const { ctx } = harness();
  const result = runWrite("set_layout", { node_id: "nope", width: "10px" }, ctx);
  assert.equal(result.ok, false);
});

console.log(`\n${passed} checks passed`);
