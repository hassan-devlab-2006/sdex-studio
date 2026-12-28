const B = 'https://sdex-studio.vercel.app';
const log = []; let calls = 0; const t0 = Date.now();
const rpcCall = async (method, params) => {
  calls++;
  const s = Date.now();
  const r = await fetch(B + '/api/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: calls, method, params }) });
  const j = await r.json();
  const text = j?.result?.content?.[0]?.text;
  log.push({ n: calls, tool: params?.name ?? method, http: r.status, ms: Date.now() - s, bytes: text ? text.length : 0, out: (text ?? '').slice(0, 120).replace(/\s+/g, ' ') });
  return { json: j, text, parsed: (() => { try { return JSON.parse(text); } catch { return null; } })() };
};
const tool = (name, args) => rpcCall('tools/call', { name, arguments: args });

await rpcCall('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'outside-agent', version: '1' } });
const idx = await tool('library_index', {});
const cats = idx.parsed?.categories ?? [];
// 1. Discovery: find templates by words an agent would use, with their parts inline.
const list = await tool('list_templates', { query: 'bank', limit: 6, sections: true });
const picks = (list.parsed?.templates ?? []);
const chosen = picks.slice(0, 4);
// 2. One call from nothing to a project.
const proj = await tool('create_project', { name: 'Meridian Capital' });
const pid = proj.parsed?.projectId, pkey = proj.parsed?.projectKey;
// 3. Compose: base + parts pulled from several different templates in one call.
const parts = [];
for (let i = 0; i < chosen.length; i++) {
  const secs = chosen[i].sections ?? [];
  const pick = secs.find((x) => /hero/i.test(x)) && i === 0 ? secs.find((x) => /hero/i.test(x)) : secs.find((x) => /pricing|features|stats|testimon|cta|footer|faq/i.test(x)) ?? secs[0];
  if (pick) parts.push({ templateId: chosen[i].id, section: pick, intoScreen: 'home' });
}
const composed = await tool('compose', { base: chosen[0]?.id, brand: 'Meridian Capital', parts, projectId: pid, projectKey: pkey });
const built = composed.parsed;
// 4. Preview link.
const info = await tool('get_project', { projectId: pid, projectKey: pkey, outline: true });
const share = await tool('render_preview', { projectId: pid, projectKey: pkey, screen: 'home' });
// the previewUrl comes from create/build replies; fetch it from a build_platform-free path: ask for it via create reply
const createAgain = null;
console.log(JSON.stringify({
  totalCalls: calls, wallMs: Date.now() - t0,
  categories: cats.slice(0, 6),
  templatesFound: list.parsed?.total, picked: chosen.map((t) => ({ id: t.id, name: t.name, parts: (t.sections || []).length })),
  partsPulled: parts, composeOk: !!built, nodes: built?.nodes, failed: built?.failed,
  projectId: pid, previewUrl: proj.parsed?.previewUrl,
  log,
}, null, 1));
