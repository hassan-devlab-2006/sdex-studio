import assert from "node:assert/strict";
import { RunLog, toThreadMessage } from "../src/lib/agent/dispatcher";
import { CANCELLED, DUPLICATE, INTERRUPTED, runTurn, type TurnCall, type TurnDeps } from "../src/lib/agent/turn";
import type { StreamEvent, WireMessage } from "../src/lib/agent/provider";

let passed = 0;
const t = async (name: string, fn: () => void | Promise<void>) => { await fn(); passed++; console.log("ok  ", name); };

type Script = (emit: (e: StreamEvent) => void, signal: AbortSignal) => Promise<void> | void;
const start = (id: string, name: string, input: unknown): StreamEvent => ({ type: "tool-start", call: { id, name, input } });

/** A fake editor: a canvas that counts blocks, with the same ok/error shape as the real tools. */
function harness(steps: Script[], over: Partial<TurnDeps> = {}) {
  const canvas: string[] = [];
  const undo: string[] = [];
  const settled: { id: string; ok: boolean; error?: string }[] = [];
  const log = new RunLog("run", new Set(["add_section"]));
  const wire: WireMessage[] = [{ role: "user", text: "build it" }];
  const controller = new AbortController();
  let n = 0;
  const deps: TurnDeps = {
    signal: controller.signal,
    wire,
    stream: async (_w, signal, emit) => { await steps[n++]!(emit, signal); },
    onStreamEvent: (e) => {
      if (e.type === "tool-start") {
        log.push({ type: "tool.started", callId: e.call.id, name: e.call.name });
        log.push({ type: "tool.arguments", callId: e.call.id, input: e.call.input });
      }
    },
    execute: (call: TurnCall) => {
      if (call.name === "add_section") {
        canvas.push(String((call.input as { preset?: string }).preset));
        undo.push("add_section");
        return { ok: true, result: { id: `n${canvas.length}` }, revision: canvas.length };
      }
      return { ok: false, error: `unknown tool ${call.name}`, revision: 0 };
    },
    onCallSettled: (call, r) => {
      settled.push({ id: call.id, ok: r.ok, ...(r.ok ? {} : { error: r.error }) });
      if (r.ok) log.push({ type: "tool.result", callId: call.id, result: r.result });
      else log.push({ type: "tool.failed", callId: call.id, error: r.error });
    },
    onRetryWait: () => {},
    lastEventAt: () => Date.now(),
    touch: () => {},
    backoffMs: () => 0,
    ...over,
  };
  return { deps, canvas, undo, settled, log, wire, controller };
}

await t("a step that writes and then fails leaves the canvas untouched, and its retry writes once", async () => {
  const h = harness([
    // Attempt one: the call arrives, then the provider answers 503 before the stream ends.
    (emit) => { emit(start("old-1", "add_section", { preset: "hero" })); throw new Error("503 service unavailable"); },
    // Attempt two replays the step; the provider hands out a new call id.
    (emit) => { emit(start("new-1", "add_section", { preset: "hero" })); },
    // Step two: nothing more to do.
    () => {},
  ]);
  const out = await runTurn(h.deps);
  assert.equal(out.end, "completed");
  assert.deepEqual(h.canvas, ["hero"], "the canvas changed exactly once");
  assert.equal(h.undo.length, 1, "one undo step");
  // The conversation records both: the discarded call is closed with a reason, the real one landed.
  const old = h.settled.find((s) => s.id === "old-1")!;
  assert.equal(old.ok, false);
  assert.equal(old.error, INTERRUPTED);
  assert.equal(h.settled.find((s) => s.id === "new-1")!.ok, true);
  // The wire names only the retried call, and it has its result.
  const asked = h.wire.flatMap((m) => (m.role === "assistant" ? m.toolCalls ?? [] : []));
  assert.deepEqual(asked.map((c) => c.id), ["new-1"]);
  assert.ok(h.wire.some((m) => m.role === "tool" && m.toolCallId === "new-1"));
  assert.equal(h.log.changes, 1, "the run counts one applied write, not two");
  assert.equal(h.log.events.filter((e) => e.type === "tool.started").length, 2, "both attempts are visible in the record");
});

await t("a retry after the 75 second stall behaves the same as one after a 429", async () => {
  const h = harness([
    (emit, signal) => { emit(start("a", "add_section", { preset: "faq" })); return new Promise<void>((_r, rej) => signal.addEventListener("abort", () => rej(new Error("The operation was aborted")))); },
    (emit) => { emit(start("b", "add_section", { preset: "faq" })); },
    () => {},
  ], { idleMs: 0, lastEventAt: (() => { let first = true; return () => (first ? ((first = false), 0) : Date.now()); })() });
  // Shrink the 5 second idle poll so the test does not wait for it.
  const realSet = globalThis.setInterval;
  globalThis.setInterval = ((fn: () => void, _ms?: number) => realSet(fn, 5)) as typeof setInterval;
  try {
    const out = await runTurn(h.deps);
    assert.equal(out.end, "completed");
    assert.deepEqual(h.canvas, ["faq"]);
  } finally {
    globalThis.setInterval = realSet;
  }
});

await t("identical calls inside one step run once, and the repeat is answered, not dropped", async () => {
  const h = harness([
    (emit) => {
      emit(start("c1", "add_section", { preset: "pricing", position: 2 }));
      emit(start("c2", "add_section", { position: 2, preset: "pricing" }));
      emit(start("c3", "add_section", { preset: "footer" }));
    },
    () => {},
  ]);
  const out = await runTurn(h.deps);
  assert.deepEqual(h.canvas, ["pricing", "footer"]);
  assert.equal(h.settled.find((s) => s.id === "c2")!.error, DUPLICATE);
  const answered = h.wire.filter((m) => m.role === "tool").map((m) => (m as { toolCallId: string }).toolCallId);
  assert.deepEqual(answered, ["c1", "c2", "c3"], "every call in the wire has a result");
  assert.equal(out.toolFailures, 0);
  assert.equal(h.log.changes, 2);
});

await t("every successful step clears its idle interval", async () => {
  const realSet = globalThis.setInterval;
  const realClear = globalThis.clearInterval;
  const open = new Set<unknown>();
  globalThis.setInterval = ((fn: () => void, ms?: number) => { const id = realSet(fn, ms); open.add(id); return id; }) as typeof setInterval;
  globalThis.clearInterval = ((id: Parameters<typeof clearInterval>[0]) => { open.delete(id); realClear(id); }) as typeof clearInterval;
  try {
    const h = harness([
      (emit) => emit(start("s1", "add_section", { preset: "a" })),
      (emit) => emit(start("s2", "add_section", { preset: "b" })),
      () => {},
    ]);
    const out = await runTurn(h.deps);
    assert.equal(out.end, "completed");
    assert.equal(open.size, 0, "no interval is left running");
  } finally {
    globalThis.setInterval = realSet;
    globalThis.clearInterval = realClear;
  }
});

await t("a stop during the retry backoff ends the wait at once", async () => {
  let h!: ReturnType<typeof harness>;
  h = harness([() => { throw new Error("429 too many requests"); }], { backoffMs: () => 30000, sleep: undefined });
  const began = Date.now();
  setTimeout(() => h.controller.abort(), 30);
  const out = await runTurn(h.deps);
  assert.equal(out.end, "cancelled");
  assert.ok(Date.now() - began < 1500, "it did not sit out the 30 second backoff");
});

await t("a stop reaches the stream that is open, not only the next step", async () => {
  const h = harness([(_emit, signal) => new Promise<void>((_r, rej) => signal.addEventListener("abort", () => rej(new Error("aborted"))))]);
  setTimeout(() => h.controller.abort(), 20);
  const out = await runTurn(h.deps);
  assert.equal(out.end, "cancelled");
});

await t("a turn that fails after its retries is failed, not completed", async () => {
  const h = harness(Array.from({ length: 5 }, () => () => { throw new Error("503 service unavailable"); }));
  const out = await runTurn(h.deps);
  assert.equal(out.end, "failed");
  assert.match(out.error ?? "", /503/);
  h.log.fail(out.error!);
  assert.equal(h.log.events.some((e) => e.type === "run.completed"), false);
  assert.deepEqual(toThreadMessage(h.log.events, "m").status, { type: "incomplete", reason: "error", error: out.error });
  // A refusal that is not transient fails at once.
  const h2 = harness([() => { throw new Error("401 bad key"); }]);
  assert.equal((await runTurn(h2.deps)).end, "failed");
});

await t("a turn still asking for tools at the ceiling is recorded as stopped at the ceiling", async () => {
  const h = harness(Array.from({ length: 3 }, (_v, i) => (emit: (e: StreamEvent) => void) => emit(start(`k${i}`, "add_section", { preset: `p${i}` }))), { maxSteps: 3 });
  const out = await runTurn(h.deps);
  assert.equal(out.end, "ceiling");
  assert.equal(out.stepsRun, 3);
  h.log.stopAtCeiling(out.stepsRun);
  assert.deepEqual(toThreadMessage(h.log.events, "m").status, { type: "incomplete", reason: "length" });
  assert.equal(h.canvas.length, 3);
});

await t("a stop between calls answers the calls that did not run with a cancellation", async () => {
  let h!: ReturnType<typeof harness>;
  h = harness([(emit) => { emit(start("x1", "add_section", { preset: "one" })); emit(start("x2", "add_section", { preset: "two" })); }]);
  const run = h.deps.execute;
  h.deps.execute = (call) => { const r = run(call); h.controller.abort(); return r; };
  const out = await runTurn(h.deps);
  assert.equal(out.end, "cancelled");
  assert.deepEqual(h.canvas, ["one"]);
  assert.equal(h.settled.find((s) => s.id === "x2")!.error, CANCELLED);
  const answered = h.wire.filter((m) => m.role === "tool").map((m) => (m as { toolCallId: string }).toolCallId);
  assert.deepEqual(answered, ["x1", "x2"]);
});

await t("a tool that fails inside a stream that succeeded is counted as a failure, not as a clean turn", async () => {
  const h = harness([(emit) => emit(start("f1", "mystery", {})), () => {}]);
  const out = await runTurn(h.deps);
  assert.equal(out.end, "completed", "the stream finished");
  assert.equal(out.toolFailures, 1, "and the tool still failed");
  assert.ok(h.wire.some((m) => m.role === "tool" && m.toolCallId === "f1" && /unknown tool/.test(m.text)));
});

await t("the applied count only includes writes that reported success", () => {
  const log = new RunLog("r", new Set(["add_section", "edit_content", "delete_blocks"]));
  log.push({ type: "tool.started", callId: "ok", name: "add_section" });
  log.push({ type: "tool.result", callId: "ok", result: { id: "n1" } });
  log.push({ type: "tool.started", callId: "bad-flag", name: "edit_content" });
  log.push({ type: "tool.result", callId: "bad-flag", result: { ok: false, error: "no block" } });
  log.push({ type: "tool.started", callId: "bad-err", name: "edit_content" });
  log.push({ type: "tool.result", callId: "bad-err", result: { error: "nothing to change" } });
  log.push({ type: "tool.started", callId: "failed", name: "delete_blocks" });
  log.push({ type: "tool.failed", callId: "failed", error: "no ids given" });
  assert.equal(log.changes, 1);
});

console.log(`\n${passed} turn-loop tests passed`);
