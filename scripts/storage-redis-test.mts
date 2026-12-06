/**
 * The Redis backend against a fake Upstash endpoint: no account, no credentials, no network.
 * It proves the three things the storage interface cannot lose: a create-once put refuses an existing key,
 * a value larger than one Redis value round-trips, and list() pages with SCAN until it has everything.
 */
process.env.STORAGE_BACKEND = "redis";
process.env.STORAGE_REDIS_URL = "https://fake.upstash.test";
process.env.STORAGE_REDIS_TOKEN = "test-token";
process.env.VERCEL_ENV = "production";

const db = new Map<string, string>();
const commands: string[][] = [];
let scanPageSize = 2;

globalThis.fetch = (async (_url: unknown, init: { body?: unknown }) => {
  const parts = JSON.parse(String(init?.body ?? "[]")) as string[];
  commands.push(parts);
  const [cmd, ...args] = parts;
  let result: unknown = null;
  if (cmd === "SET") {
    const [key, value, opt] = args;
    if (opt === "NX" && db.has(key)) result = null;
    else { db.set(key, value); result = "OK"; }
  } else if (cmd === "GET") result = db.get(args[0]) ?? null;
  else if (cmd === "DEL") result = db.delete(args[0]) ? 1 : 0;
  else if (cmd === "SCAN") {
    const match = args[args.indexOf("MATCH") + 1] ?? "*";
    const re = new RegExp("^" + match.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$");
    const keys = [...db.keys()].filter((k) => re.test(k));
    const start = args[0] === "0" ? 0 : Number(args[0]);
    const page = keys.slice(start, start + scanPageSize);
    const next = start + scanPageSize < keys.length ? String(start + scanPageSize) : "0";
    result = [next, page];
  }
  return new Response(JSON.stringify({ result }), { status: 200 });
}) as unknown as typeof fetch;

const { put, get, del, list, storageBackend } = await import("../src/lib/server/storage");

let fails = 0;
const check = (name: string, ok: boolean, extra = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`); if (!ok) fails += 1; };
const text = async (pathname: string) => { const r = await get(pathname); return r.statusCode === 200 && r.stream ? await new Response(r.stream).text() : null; };

check("backend is redis", storageBackend === "redis");

await put("projects/p_abc/meta.json", JSON.stringify({ name: "A" }), { contentType: "application/json" });
check("put then get", (await text("projects/p_abc/meta.json")) === JSON.stringify({ name: "A" }));
check("missing key is a 404", (await get("projects/nope/meta.json")).statusCode === 404);
check("keys carry the environment prefix", [...db.keys()].every((k) => k.startsWith("production:")), [...db.keys()][0]);

// create-once: the OAuth nonce marker depends on this
await put("oauth-used/abc", "1", { allowOverwrite: false });
let refused = false;
try { await put("oauth-used/abc", "1", { allowOverwrite: false }); } catch { refused = true; }
check("create-once put refuses an existing key", refused);
check("overwrite still allowed when asked", await put("oauth-used/abc", "2").then(() => text("oauth-used/abc")).then((v) => v === "2"));

// a value past one Redis value round-trips through chunks
const big = "x".repeat(1_250_000);
await put("projects/p_big/ast.json", big, { contentType: "application/json" });
const back = await text("projects/p_big/ast.json");
check("a 1.25 MB value round-trips", back === big, `${back?.length} bytes back`);
check("it was stored as chunks", [...db.keys()].some((k) => k.includes("p_big/ast.json#1")));

// binary round-trip
const bytes = new Uint8Array([0, 1, 2, 250, 255]);
await put("uploads/img1", bytes, { contentType: "image/png" });
const got = await get("uploads/img1");
const arr = new Uint8Array(await new Response(got.stream!).arrayBuffer());
check("binary bytes round-trip", arr.length === 5 && arr[3] === 250 && arr[4] === 255);

// list pages with SCAN and returns everything
for (const n of ["a", "b", "c", "d", "e"]) await put(`tasks/${n}.json`, "{}");
const listed = await list({ prefix: "tasks/" });
check("list returns every key across SCAN pages", listed.blobs.length === 5, `${listed.blobs.length} keys, page size ${scanPageSize}`);
check("list strips the environment prefix", listed.blobs.every((b) => b.pathname.startsWith("tasks/")), listed.blobs[0]?.pathname);

// delete removes chunks too
await del("projects/p_big/ast.json");
check("delete removes the value", (await get("projects/p_big/ast.json")).statusCode === 404);
check("delete removes its chunks", ![...db.keys()].some((k) => k.includes("p_big/ast.json#")));

console.log(`\n${commands.length} redis commands for ${db.size} keys left`);
console.log(fails ? `FAIL ${fails}` : "all checks pass");
process.exit(fails ? 1 : 0);
