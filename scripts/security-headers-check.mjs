#!/usr/bin/env node
/**
 * Header / config / data-exposure check for a running SDEX deployment.
 *
 *   node scripts/security-headers-check.mjs [baseUrl]
 *
 * Exits non-zero if any check fails. Run it before a deploy (expect failures) and after (expect all PASS).
 * Only ever point it at a deployment you own: it makes ordinary unauthenticated GET/OPTIONS requests.
 */
const B = (process.argv[2] || process.env.SDEX_BASE || "https://sdex-studio.vercel.app").replace(/\/+$/, "");

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
}

async function head(path, init) {
  const r = await fetch(B + path, { redirect: "manual", ...init });
  return r;
}
const h = (r, k) => (r.headers.get(k) || "").toLowerCase();

async function main() {
  // 1. Page headers
  const page = await head("/");
  const csp = h(page, "content-security-policy");
  check("CSP present on /", csp.length > 0, csp.slice(0, 40) + "...");
  check("CSP blocks plugins (object-src 'none')", csp.includes("object-src 'none'"));
  check("CSP pins base-uri", csp.includes("base-uri"));
  check("CSP restricts form-action", csp.includes("form-action"));
  check("CSP blocks framing", csp.includes("frame-ancestors"));
  check("HSTS present", h(page, "strict-transport-security").includes("max-age="));
  check("nosniff", h(page, "x-content-type-options") === "nosniff");
  check("referrer-policy no-referrer", h(page, "referrer-policy") === "no-referrer");
  check("cross-origin-resource-policy set", h(page, "cross-origin-resource-policy").length > 0);
  check("permissions-policy set", h(page, "permissions-policy").includes("camera=()"));
  check("no x-powered-by", h(page, "x-powered-by") === "");

  // 2. API responses are not cacheable and are not shared-cacheable
  const unauth = await head("/api/v1/projects/p_securityprobe");
  check("/api/v1 sends no-store", h(unauth, "cache-control").includes("no-store"), h(unauth, "cache-control"));
  check("/api/v1 varies on Authorization", h(unauth, "vary").includes("authorization"), h(unauth, "vary"));
  check("/api/v1 rejects anonymous project reads", unauth.status === 401, `status ${unauth.status}`);

  const tok = await head("/oauth/token", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  check("/oauth/token sends no-store", h(tok, "cache-control").includes("no-store"), h(tok, "cache-control"));

  // 3. Discovery documents never echo a spoofed host
  const spoof = await head("/.well-known/oauth-authorization-server", { headers: { "x-forwarded-host": "attacker.example" } });
  const issuer = (await spoof.text()).match(/"issuer":"([^"]+)"/)?.[1] ?? "";
  check("issuer not attacker-controlled", issuer.length > 0 && !issuer.includes("attacker.example"), issuer);

  // 4. Config files
  const robots = await head("/robots.txt");
  const robotsBody = robots.status === 200 ? await robots.text() : "";
  check("/robots.txt served", robots.status === 200, `status ${robots.status}`);
  check("robots.txt keeps /api out of crawlers", /disallow:\s*\/api\//i.test(robotsBody));

  // 5. No source maps, no dev endpoints
  const map = await head("/_next/static/chunks/app/page.js.map");
  check("source maps not served", map.status === 403 || map.status === 404, `status ${map.status}`);
  const hmr = await head("/_next/webpack-hmr");
  check("dev HMR endpoint not exposed", hmr.status === 404, `status ${hmr.status}`);

  // 6. MCP requires credentials for tool calls
  const mcp = await fetch(`${B}/api/mcp`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "list_projects", arguments: {} } }) });
  const mcpBody = await mcp.text();
  check("MCP tool calls need auth", mcpBody.includes("authorization required") || mcp.status === 401, `status ${mcp.status}`);

  // 7. Image optimizer refuses remote and SVG sources (SSRF / RCE class)
  const ssrf = await head("/_next/image?url=http%3A%2F%2F169.254.169.254%2Flatest%2Fmeta-data%2F&w=64&q=75");
  check("image optimizer refuses remote URLs", ssrf.status === 400, `status ${ssrf.status}`);

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} passed against ${B}`);
  if (failed.length) {
    console.log("failing: " + failed.map((f) => f.name).join("; "));
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error("check failed to run:", e.message);
  process.exitCode = 2;
});
