/**
 * What the extra hop costs: submit to first token, route versus direct.
 *
 * In a browser a turn goes to the app's own route, which reads the key, calls the provider and relays
 * the stream back. In the desktop app the main process calls the provider itself. The difference is
 * one local round trip plus a relay of every chunk - this measures it.
 *
 * The provider here is a local stand-in that answers in the same wire shape (OpenAI-style SSE) and
 * sends its first token immediately, so the number is the cost of the hop alone and not of any model's
 * thinking time. The route side is a relay that does what the route does - read the body, fetch
 * upstream, stream the answer back chunk by chunk - because the real route cannot be started in this
 * environment; it therefore understates the real route, which also runs inside Next.
 *
 *   npm run measure:direct
 */

import http from "node:http";

const ITERATIONS = 30;
const FIRST_TOKEN = "Hel";
const REST = ["lo", " there", ", this is", " the answer", "."];

function listen(server: http.Server): Promise<number> {
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve((server.address() as { port: number }).port)));
}

/** The provider stand-in: an SSE answer whose first token leaves immediately. */
function providerStub() {
  return http.createServer((req, res) => {
    if (req.method !== "POST") {
      res.writeHead(405).end();
      return;
    }
    req.resume();
    req.on("end", () => {
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" });
      const frame = (text: string) => `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`;
      res.write(frame(FIRST_TOKEN));
      let i = 0;
      const tick = setInterval(() => {
        if (i >= REST.length) {
          clearInterval(tick);
          res.write("data: [DONE]\n\n");
          res.end();
          return;
        }
        res.write(frame(REST[i++]!));
      }, 4);
    });
  });
}

/** What the route does with a turn: read it, fetch upstream, relay the stream back. */
function routeRelay(upstreamUrl: string) {
  return http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(chunk as Buffer));
    req.on("end", async () => {
      const upstream = await fetch(upstreamUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: Buffer.concat(chunks),
      });
      res.writeHead(upstream.status, { "content-type": "text/event-stream", "cache-control": "no-store" });
      const reader = upstream.body!.getReader();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        res.write(value);
      }
      res.end();
    });
  });
}

/** Milliseconds from sending the request to the first `data:` frame arriving. */
async function firstToken(url: string, body: string): Promise<number> {
  const started = performance.now();
  const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body });
  if (!response.body) throw new Error(`no body from ${url}`);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if (decoder.decode(value, { stream: true }).includes("data:")) {
      const elapsed = performance.now() - started;
      // Drain the rest so the next turn starts from a quiet socket.
      for (;;) {
        const next = await reader.read();
        if (next.done) break;
      }
      return elapsed;
    }
  }
  throw new Error(`no first token from ${url}`);
}

const pct = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]!;
const summary = (label: string, samples: number[]) => {
  const sorted = [...samples].sort((a, b) => a - b);
  console.log(
    `${label.padEnd(10)} n=${sorted.length}  p50 ${pct(sorted, 50).toFixed(1)}ms  p95 ${pct(sorted, 95).toFixed(1)}ms  min ${sorted[0]!.toFixed(1)}ms`,
  );
  return { p50: pct(sorted, 50), p95: pct(sorted, 95) };
};

const provider = providerStub();
const providerPort = await listen(provider);
const relay = routeRelay(`http://127.0.0.1:${providerPort}/v1/chat/completions`);
const relayPort = await listen(relay);

const body = JSON.stringify({
  model: "stand-in",
  messages: [{ role: "user", content: "Say hello." }],
  stream: true,
});

const directUrl = `http://127.0.0.1:${providerPort}/v1/chat/completions`;
const routeUrl = `http://127.0.0.1:${relayPort}/api/v1/agent/chat`;

// One warm-up each, so a cold connection is not counted as the hop.
await firstToken(directUrl, body);
await firstToken(routeUrl, body);

const direct: number[] = [];
const route: number[] = [];
for (let i = 0; i < ITERATIONS; i++) {
  direct.push(await firstToken(directUrl, body));
  route.push(await firstToken(routeUrl, body));
}

console.log(`\nsubmit to first token, ${ITERATIONS} turns each, local stand-in provider:\n`);
const d = summary("direct", direct);
const r = summary("route", route);
console.log(`\nthe hop costs ${(r.p50 - d.p50).toFixed(1)}ms at p50 (${(r.p95 - d.p95).toFixed(1)}ms at p95)`);
console.log("the provider is local and answers at once: this is the hop, not a model's thinking time");

relay.close();
provider.close();
