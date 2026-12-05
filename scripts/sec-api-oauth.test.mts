/**
 * Regression tests for the API/MCP/OAuth hardening.
 *   npx tsx scripts/sec-api-oauth.test.mts
 * Each check names the live behaviour it replaces, so a failure means the hole is open again.
 */
import { idleProjectIds, isIdleProject, MAX_PROJECTS } from "../src/lib/server/limits";
import { readJsonLimited, readFormLimited, readBodyLimited } from "../src/lib/server/body";
import { sniffImage } from "../src/lib/server/imagecheck";
import { consumeCode, sign, verify } from "../src/lib/server/oauth";

const now = Date.now();
const day = 86_400_000;
let pass = 0, fail = 0;
const check = (name: string, ok: boolean, detail = "") => { if (ok) { pass++; console.log(`PASS ${name} ${detail}`); } else { fail++; console.log(`FAIL ${name} ${detail}`); } };

// ---- 1. abandoned-create pruning keeps the shared store from filling ----
const recs: Record<string, any> = {};
const REAL = MAX_PROJECTS - 20; // fixture scales with the configured cap (merged cap is 1000, not 500)
for (let i = 0; i < REAL; i++) recs[`p_real${i}`] = { rev: 3, createdAt: new Date(now - 40 * day).toISOString(), lastUsed: new Date(now - day).toISOString() };
for (let i = 0; i < 20; i++) recs[`p_idle${i}`] = { rev: 1, createdAt: new Date(now - 30 * day).toISOString() };
const beforeCount = Object.keys(recs).length;
const idle = idleProjectIds(recs, now);
const afterCount = beforeCount - idle.length;
check("store at cap blocks a new create (old behaviour)", beforeCount >= MAX_PROJECTS, `count=${beforeCount} cap=${MAX_PROJECTS}`);
check("prune reclaims abandoned creates", idle.length === 20 && afterCount === REAL, `reclaimed=${idle.length} after=${afterCount}`);
check("prune never touches a used project", !idle.some((id) => id.startsWith("p_real")));
check("prune keeps a fresh abandoned create (under 24h)", !isIdleProject({ rev: 1, createdAt: new Date(now - 60_000).toISOString() }, now));
check("prune keeps a written project", !isIdleProject({ rev: 2, createdAt: new Date(now - 30 * day).toISOString() }, now));
check("prune keeps a workspace member", !isIdleProject({ rev: 1, ws: "w_x", createdAt: new Date(now - 30 * day).toISOString() }, now));
check("prune keeps a trashed project", !isIdleProject({ rev: 1, trashedAt: new Date().toISOString(), createdAt: new Date(now - 30 * day).toISOString() }, now));
check("prune keeps a workspace record", !isIdleProject({ kind: "workspace", rev: 1, createdAt: new Date(now - 30 * day).toISOString() }, now));

// ---- 2. body ceiling on the unauthenticated token endpoint ----
const big = JSON.stringify({ grant_type: "refresh_token", refresh_token: "x", pad: "A".repeat(3_000_000) });
const bigRes = new Request("https://x.test/oauth/token", { method: "POST", headers: { "content-type": "application/json" }, body: big });
const bigOut = await readJsonLimited(bigRes);
check("3 MB JSON body refused", bigOut === null, `result=${bigOut === null ? "null" : "parsed"}`);
const okRes = new Request("https://x.test/oauth/token", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ grant_type: "refresh_token", refresh_token: "abc" }) });
const okOut = await readJsonLimited<{ grant_type: string }>(okRes);
check("normal JSON body still parsed", okOut?.grant_type === "refresh_token");
const formRes = new Request("https://x.test/oauth/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "grant_type=authorization_code&code=abc.def" });
const formOut = await readFormLimited(formRes);
check("form body parsed", formOut?.code === "abc.def", JSON.stringify(formOut));
const declaredBig = new Request("https://x.test/oauth/token", { method: "POST", headers: { "content-length": "99999999", "content-type": "application/json" }, body: "{}" });
check("oversized declared length refused before reading", (await readBodyLimited(declaredBig)) === null);

// ---- 3. image sniffing ----
const fakePng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
check("8-byte magic-only PNG rejected (was accepted live)", sniffImage("png", fakePng) === false);
const png = new Uint8Array(64); png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]); png.set([0x49, 0x48, 0x44, 0x52], 12);
check("real PNG header accepted", sniffImage("png", png) === true);
const jpg = new Uint8Array(200); jpg.set([0xff, 0xd8, 0xff, 0xe0], 0);
check("real JPEG header accepted", sniffImage("jpg", jpg) === true);
const jpgFake = new Uint8Array(200); jpgFake.set([0xff, 0xd8, 0xff, 0x00], 0);
check("JPEG magic with a bogus segment rejected", sniffImage("jpg", jpgFake) === false);
const txt = new TextEncoder().encode("<html>not an image at all, just text padding padding</html>");
check("text rejected for every type", !sniffImage("png", txt) && !sniffImage("jpg", txt) && !sniffImage("gif", txt) && !sniffImage("webp", txt));

// ---- 4. OAuth code single use ----
const code = sign({ t: "code", p: "p_TEST", cc: "chal", ru: "https://example.com/cb", cid: "c_TEST" }, 300);
check("code verifies", verify(code, "code") !== null);
check("first redemption allowed", consumeCode(code) === true);
check("second redemption refused (was 200 live)", consumeCode(code) === false);
check("third redemption refused", consumeCode(code) === false);
const other = sign({ t: "code", p: "p_OTHER", cc: "chal2", ru: "https://example.com/cb", cid: "c_TEST" }, 300);
check("a different code still works", consumeCode(other) === true);

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
