const B = "https://sdex-studio.vercel.app";
let n = 0;

const post = async (method, params, project, key) => {
  const url = B + "/api/mcp" + (project ? "?project=" + project : "");
  const headers = { "content-type": "application/json", accept: "application/json, text/event-stream" };
  if (key) headers.authorization = "Bearer " + key;
  const r = await fetch(url, { method: "POST", headers, body: JSON.stringify({ jsonrpc: "2.0", id: ++n, method, params }) });
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* stream */ }
  if (!json) {
    const line = text.split("\n").find((l) => l.startsWith("data:"));
    if (line) json = JSON.parse(line.slice(5).trim());
  }
  return { status: r.status, json };
};

const call = async (name, args, project, key) => {
  const r = await post("tools/call", { name, arguments: { projectId: project, projectKey: key, ...args } }, project, key);
  const t = r.json?.result?.content?.[0]?.text ?? "";
  let p = null;
  try { p = JSON.parse(t); } catch { /* html */ }
  return { p, t, err: !!r.json?.result?.isError, http: r.status };
};

const SUBJECTS = [
  { name: "Salt & Ember", description: "a wood-fired restaurant in Hurghada serving the day's catch" },
  { name: "Marta Vidal", description: "portfolio of a freelance graphic designer working on brand identities" },
  { name: "Relay", description: "developer documentation for a webhook delivery API" },
];

await post("initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "gen-live", version: "1" } });

const out = [];
for (const subject of SUBJECTS) {
  const created = await call("create_project", { name: subject.name }, "", "");
  const pid = created.p?.projectId ?? "";
  const key = created.p?.projectKey ?? "";
  if (!pid) { out.push({ subject: subject.name, error: created.t.slice(0, 200) }); continue; }
  const built = await call("build_platform", subject, pid, key);
  const preview = await call("render_preview", { screen: "home" }, pid, key);
  const html = preview.t || "";
  out.push({
    subject: subject.name,
    projectId: pid,
    shareUrl: built.p?.previewUrl ?? "",
    archetype: built.p?.archetype,
    brand: built.p?.brand,
    nodes: built.p?.nodes,
    pages: built.p?.pages,
    links: built.p?.links,
    h1: (html.match(/<h1[ >]/g) ?? []).length,
    images: (html.match(/\/brandimg\//g) ?? []).length,
    error: built.err ? built.t.slice(0, 160) : undefined,
  });
}
console.log(JSON.stringify(out, null, 1));
