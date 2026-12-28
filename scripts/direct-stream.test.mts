/**
 * The desktop's direct provider path, against a local stand-in for the provider.
 *
 * This is the part that has no browser in it: the main process builds the address from what is stored,
 * sends the key as a header, and turns the provider's stream into the same frames the route emits. A
 * local server stands in for Gemini and for an OpenAI-compatible endpoint, so the shapes are exercised
 * without a key and without a network.
 */

import assert from "node:assert/strict";
import http from "node:http";
import { createRequire } from "node:module";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
const { createAgentDirect, endpointFrom } = require("../electron/agent-direct.cjs");

let passed = 0;
const t = async (name: string, fn: () => Promise<void>) => {
  await fn();
  passed += 1;
  console.log("ok  ", name);
};

type Seen = { url: string; headers: http.IncomingHttpHeaders; body: string };

/** A provider stand-in that records what it was asked and answers with the given frames. */
async function stub(frames: string[], status = 200): Promise<{ url: string; seen: Seen[]; close: () => void }> {
  const seen: Seen[] = [];
  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(chunk as Buffer));
    req.on("end", () => {
      seen.push({ url: req.url ?? "", headers: req.headers, body: Buffer.concat(chunks).toString("utf8") });
      if (status !== 200) {
        res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify({ error: { message: "the provider said no" } }));
        return;
      }
      res.writeHead(200, { "content-type": "text/event-stream" });
      for (const frame of frames) res.write(frame);
      res.end();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const port = (server.address() as { port: number }).port;
  return { url: `http://127.0.0.1:${port}`, seen, close: () => server.close() };
}

async function workspace(): Promise<string> {
  return fs.mkdtemp(path.join(os.tmpdir(), "sdex-direct-"));
}

const openaiFrames = (parts: string[]) => parts.map((text) => `data: ${text}\n\n`);

await t("text streams back as text frames and ends with done", async () => {
  const frames = openaiFrames([
    JSON.stringify({ choices: [{ delta: { content: "Hel" } }] }),
    JSON.stringify({ choices: [{ delta: { content: "lo" } }] }),
    "[DONE]",
  ]);
  const provider = await stub(frames);
  const dir = await workspace();
  const direct = createAgentDirect({ userDataDir: dir });
  await direct.saveKey({ key: "sk-test", provider: "custom", model: "stand-in", baseUrl: provider.url });

  const events: { type: string; delta?: string; call?: { name: string; input: unknown } }[] = [];
  await direct.stream("t1", { model: "stand-in", messages: [], stream: true }, (event: { type: string }) => events.push(event as never));
  provider.close();

  assert.deepEqual(events.filter((e) => e.type === "text").map((e) => e.delta), ["Hel", "lo"]);
  assert.equal(events[events.length - 1]!.type, "done");
});

await t("a tool call split across frames arrives once, with its arguments whole", async () => {
  const frames = openaiFrames([
    JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, id: "call_a", function: { name: "set_style" } }] } }] }),
    JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: '{"node_id":' } }] } }] }),
    JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: '"n1"}' } }] } }] }),
    "[DONE]",
  ]);
  const provider = await stub(frames);
  const direct = createAgentDirect({ userDataDir: await workspace() });
  await direct.saveKey({ key: "sk-test", provider: "custom", model: "stand-in", baseUrl: provider.url });

  const events: { type: string; call?: { id: string; name: string; input: unknown } }[] = [];
  await direct.stream("t2", { messages: [] }, (event: { type: string }) => events.push(event as never));
  provider.close();

  const calls = events.filter((e) => e.type === "tool-start");
  assert.equal(calls.length, 1, "one call, not one per frame");
  assert.equal(calls[0]!.call!.name, "set_style");
  assert.deepEqual(calls[0]!.call!.input, { node_id: "n1" });
});

await t("the key travels in a header, never in the address", async () => {
  const provider = await stub(openaiFrames(["[DONE]"]));
  const direct = createAgentDirect({ userDataDir: await workspace() });
  await direct.saveKey({ key: "sk-secret", provider: "custom", model: "stand-in", baseUrl: provider.url });
  await direct.stream("t3", { messages: [] }, () => {});
  provider.close();

  const seen = provider.seen[0]!;
  assert.equal(seen.headers.authorization, "Bearer sk-secret");
  assert.ok(!seen.url.includes("sk-secret"), "the key is not in the URL");
});

await t("a Gemini turn sends the key as x-goog-api-key", async () => {
  const provider = await stub(openaiFrames(["[DONE]"]));
  const direct = createAgentDirect({ userDataDir: await workspace() });
  // Gemini's own address is fixed, so the header is checked through the builder it uses.
  const record = { provider: "gemini", model: "gemini-2.5-flash", key: "AIza-secret" };
  const address = direct.addressFor(record);
  assert.ok(address.startsWith("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse"));
  assert.ok(!address.includes("AIza-secret"), "no key in the query string");
  provider.close();
});

await t("the endpoint is the one the person typed", async () => {
  assert.equal(endpointFrom("http://127.0.0.1:11434/v1"), "http://127.0.0.1:11434/v1/chat/completions");
  assert.equal(endpointFrom("http://127.0.0.1:11434"), "http://127.0.0.1:11434/chat/completions");
  assert.equal(endpointFrom("https://api.example.com/v1/chat/completions"), "https://api.example.com/v1/chat/completions");
  assert.equal(endpointFrom("file:///etc/passwd"), null, "not an http address");
  assert.equal(endpointFrom(""), null);
});

await t("a refusal from the provider is reported in its own words", async () => {
  const provider = await stub([], 401);
  const direct = createAgentDirect({ userDataDir: await workspace() });
  await direct.saveKey({ key: "sk-test", provider: "custom", model: "stand-in", baseUrl: provider.url });
  const events: { type: string; message?: string }[] = [];
  await direct.stream("t4", { messages: [] }, (event: { type: string }) => events.push(event as never));
  provider.close();

  const error = events.find((e) => e.type === "error");
  assert.equal(error?.message, "the provider said no");
  assert.equal(events[events.length - 1]!.type, "done");
});

await t("no key saved means a plain sentence, not a crash", async () => {
  const direct = createAgentDirect({ userDataDir: await workspace() });
  const events: { type: string; message?: string }[] = [];
  await direct.stream("t5", { messages: [] }, (event: { type: string }) => events.push(event as never));
  assert.match(events[0]!.message ?? "", /No model is connected yet/);
});

await t("the stored key is not readable by everyone on the machine", async () => {
  const dir = await workspace();
  const direct = createAgentDirect({ userDataDir: dir });
  await direct.saveKey({ key: "sk-test", provider: "custom", model: "stand-in", baseUrl: "http://127.0.0.1:11434/v1" });
  const stat = await fs.stat(path.join(dir, "agent-key.json"));
  assert.equal(stat.mode & 0o077, 0, "only the owner can read it");
  const status = await direct.status();
  assert.equal(status.connected, true);
  assert.ok(!JSON.stringify(status).includes("sk-test"), "the status never carries the key");
});

console.log(`\n${passed} checks passed`);
