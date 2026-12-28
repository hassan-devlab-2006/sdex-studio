// Direct provider mode.
//
// In the desktop app there is no reason for a turn to go through the local Next server: the main
// process can ask the provider itself, and the renderer gets the deltas over the same IPC bridge it
// already uses for the project file. One less hop per message, and the key never leaves this machine
// or reaches the page - it lives in a file next to the app's settings, readable only by this user.
//
// What this module does not do: it does not build the request body. The renderer builds it with the
// same code the route uses (src/lib/agent/wire.ts), so the two paths cannot drift into asking the
// provider two different questions. This module adds the address and the key, and nothing else.

const fs = require("node:fs/promises");
const path = require("node:path");

const GEMINI = "https://generativelanguage.googleapis.com/v1beta";
const AGNES = process.env.AGNES_BASE || "https://apihub.agnes-ai.com/v1";
const PROVIDERS = new Set(["gemini", "agnes", "custom"]);

/**
 * The custom endpoint, exactly as the person typed it.
 *
 * This is the one guard worth having: a base URL is where the key is sent, so it is used verbatim and
 * never rebuilt from parts. The only thing added is the standard chat path, and only when the typed
 * URL has no path of its own - a URL that already names its endpoint is left alone.
 */
function endpointFrom(baseUrl) {
  const raw = String(baseUrl || "").trim();
  if (!raw) return null;
  let url;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  // The host and the scheme are the person's; the standard chat path is the provider's. A URL that
  // already names its endpoint keeps it, so nothing is doubled.
  const pathname = url.pathname.replace(/\/+$/, "");
  if (!/\/chat\/completions$/.test(pathname)) url.pathname = `${pathname}/chat/completions`.replace(/\/{2,}/g, "/");
  return url.toString();
}

function createAgentDirect({ userDataDir }) {
  const keyPath = path.join(userDataDir, "agent-key.json");
  const active = new Map();

  async function readRecord() {
    try {
      const raw = await fs.readFile(keyPath, "utf8");
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.key !== "string" || !PROVIDERS.has(parsed.provider)) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  /** What the pane is allowed to know: which provider and model, never the key. */
  function statusOf(record) {
    if (!record) return { connected: false };
    return {
      connected: true,
      provider: record.provider,
      model: record.model,
      ...(record.baseUrl ? { baseUrl: record.baseUrl } : {}),
    };
  }

  async function status() {
    return statusOf(await readRecord());
  }

  async function saveKey(payload) {
    const provider = payload && payload.provider;
    const key = payload && typeof payload.key === "string" ? payload.key.trim() : "";
    if (!PROVIDERS.has(provider)) return { ok: false, error: "unknown provider" };
    if (!key) return { ok: false, error: "the key is empty" };
    const model = String(payload.model || (provider === "gemini" ? process.env.GEMINI_MODEL || "gemini-2.5-flash" : "")).trim();
    if (!model) return { ok: false, error: "the model name is empty" };
    let baseUrl = "";
    if (provider === "custom") {
      const endpoint = endpointFrom(payload.baseUrl);
      if (!endpoint) return { ok: false, error: "the endpoint is not an http(s) address" };
      baseUrl = String(payload.baseUrl).trim();
    }
    const record = { provider, model, key, ...(baseUrl ? { baseUrl } : {}), savedAt: new Date().toISOString() };
    try {
      await fs.mkdir(userDataDir, { recursive: true });
      await fs.writeFile(keyPath, JSON.stringify(record), { mode: 0o600 });
      return { ok: true, ...statusOf(record) };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "the key could not be stored" };
    }
  }

  async function clearKey() {
    await fs.rm(keyPath, { force: true });
    return { ok: true };
  }

  /** The address a turn is sent to, built from the stored record only. */
  function addressFor(record) {
    if (record.provider === "gemini") {
      // The key is sent as a header (see the call site), never in the URL: a query string is logged.
      return `${GEMINI}/models/${encodeURIComponent(record.model)}:streamGenerateContent?alt=sse`;
    }
    const base = record.provider === "custom" ? endpointFrom(record.baseUrl) : `${AGNES}/chat/completions`;
    return base;
  }

  /**
   * One turn. `body` is the provider-shaped request the renderer built; the answer is streamed back as
   * the same frames the route emits, so the pane cannot tell which path it is on.
   */
  async function stream(id, body, send) {
    const record = await readRecord();
    if (!record) {
      send({ type: "error", message: "No model is connected yet. Your message stays here until one is." });
      send({ type: "done" });
      return;
    }
    const url = addressFor(record);
    if (!url) {
      send({ type: "error", message: "The saved endpoint has no base URL. Connect it again from the chat." });
      send({ type: "done" });
      return;
    }
    const controller = new AbortController();
    active.set(id, controller);
    let response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(record.provider === "gemini" ? { "x-goog-api-key": record.key } : { authorization: `Bearer ${record.key}` }),
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (error) {
      active.delete(id);
      const aborted = error && error.name === "AbortError";
      send({ type: aborted ? "done" : "error", ...(aborted ? {} : { message: "the provider could not be reached" }) });
      return;
    }
    if (!response.ok || !response.body) {
      // The provider's own words, the same as the route returns.
      const raw = await response.text().catch(() => "");
      let message = raw.slice(0, 600);
      try {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.error && parsed.error.message) message = parsed.error.message;
      } catch {
        /* not JSON: the raw text is the message */
      }
      active.delete(id);
      send({ type: "error", message: message || `the provider refused this turn (${response.status})` });
      send({ type: "done" });
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let calls = 0;
    // OpenAI-shaped providers send a tool call in pieces: the name in the first frame, the arguments
    // over the ones after it. Collecting by index and answering once the stream ends is what keeps a
    // call from being reported with empty arguments.
    const pending = new Map();
    let skipped = 0;
    let firstSkipped = "";
    let delivered = 0;
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split("\n\n");
        buffer = frames.pop() || "";
        for (const frame of frames) {
          const line = frame.split("\n").find((entry) => entry.startsWith("data:"));
          if (!line) continue;
          const raw = line.slice(5).trim();
          if (!raw || raw === "[DONE]") continue;
          let chunk;
          try {
            chunk = JSON.parse(raw);
          } catch {
            skipped += 1;
            if (!firstSkipped) firstSkipped = raw.slice(0, 160);
            continue;
          }
          if (chunk.error && chunk.error.message) {
            send({ type: "error", message: chunk.error.message });
            continue;
          }
          for (const candidate of chunk.candidates || []) {
            for (const part of (candidate.content && candidate.content.parts) || []) {
              if (typeof part.text === "string" && part.text) {
                delivered += 1;
                send({ type: "text", delta: part.text });
              }
              if (part.functionCall && part.functionCall.name) {
                calls += 1;
                delivered += 1;
                send({ type: "tool-start", call: { id: `call_${calls}`, name: part.functionCall.name, input: part.functionCall.args || {} } });
              }
            }
          }
          for (const choice of chunk.choices || []) {
            const delta = choice.delta || {};
            if (typeof delta.content === "string" && delta.content) {
              delivered += 1;
              send({ type: "text", delta: delta.content });
            }
            for (const piece of delta.tool_calls || []) {
              const at = typeof piece.index === "number" ? piece.index : pending.size;
              const current = pending.get(at) || { id: piece.id || `call_${at}`, name: "", args: "" };
              if (piece.id) current.id = piece.id;
              const fn = piece.function || {};
              if (fn.name) current.name += fn.name;
              if (fn.arguments) current.args += fn.arguments;
              pending.set(at, current);
            }
          }
        }
      }
    } catch (error) {
      if (!(error && error.name === "AbortError")) send({ type: "error", message: "the answer stopped part way" });
    } finally {
      // The collected calls, complete, after the stream has ended.
      for (const call of pending.values()) {
        if (!call.name) continue;
        let input = {};
        try {
          input = call.args ? JSON.parse(call.args) : {};
        } catch {
          input = { _raw: call.args };
        }
        delivered += 1;
        send({ type: "tool-start", call: { id: call.id, name: call.name, input } });
      }
      if (!delivered && skipped) {
        send({ type: "error", message: `the provider's answer could not be read (${skipped} frame${skipped === 1 ? "" : "s"}): ${firstSkipped}` });
      }
      active.delete(id);
      send({ type: "done" });
    }
  }

  function cancel(id) {
    const controller = active.get(id);
    if (!controller) return { ok: false };
    controller.abort();
    active.delete(id);
    return { ok: true };
  }

  return { status, saveKey, clearKey, stream, cancel, addressFor, endpointFrom, keyPath };
}

module.exports = { createAgentDirect, endpointFrom };
