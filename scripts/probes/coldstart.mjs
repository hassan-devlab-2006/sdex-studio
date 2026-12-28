// Cold-start timer: simulates a fresh external agent (endpoint only, no key).
// Usage: node coldstart.mjs [BASE]   (default http://localhost:3100)
const BASE = process.argv[2] || 'http://localhost:3100';
let idc = 0;
const rpc = async (method, params, key) => {
  const t0 = performance.now();
  const r = await fetch(`${BASE}/api/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++idc, method, params }),
  });
  const j = await r.json();
  return { ms: Math.round(performance.now() - t0), j };
};
const step = (name, ms) => console.log(`${name.padEnd(18)} ${String(ms).padStart(6)} ms`);

const t0 = performance.now();
const init = await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'coldstart', version: '0' } });
step('initialize', init.ms);
const docs = await rpc('tools/call', { name: 'read_docs', arguments: {} });
step('read_docs', docs.ms);
const tools = await rpc('tools/list', {});
step('tools/list', tools.ms);
const created = await rpc('tools/call', { name: 'create_project', arguments: { name: 'ColdStart Probe' } });
step('create_project', created.ms);
const txt = created.j?.result?.content?.[0]?.text || '';
let pid = '', key = '';
try { const o = JSON.parse(txt); pid = o.projectId || o.id || ''; key = o.projectKey || o.key || ''; } catch { console.log('create_project parse FAIL:', txt.slice(0, 200)); process.exit(1); }
const built = await rpc('tools/call', { name: 'build_platform', arguments: { projectId: pid, projectKey: key, name: 'Terrace & Vine', description: 'Rooftop restaurant and natural wine bar', industry: 'restaurant' } }, key);
step('build_platform', built.ms);
const prev = await rpc('tools/call', { name: 'render_preview', arguments: { projectId: pid, projectKey: key, screen: 'menu' } }, key);
step('render_preview', prev.ms);
const html = prev.j?.result?.content?.[0]?.text || '';
console.log('preview bytes:', html.length, '| menu markers:', ['Starters', 'Reserve'].filter((x) => html.includes(x)).join(',') || 'NONE');
const exp = await rpc('tools/call', { name: 'export_code', arguments: { projectId: pid, projectKey: key } }, key);
step('export_code', exp.ms);
console.log('TOTAL'.padEnd(18), Math.round(performance.now() - t0), 'ms');
