import puppeteer from 'puppeteer-core';
const OLD = 'https://sdex-studio-lkc07kes2-sdex-studio.vercel.app';
const NEW = 'https://sdex-studio.vercel.app';
const out = { steps: [] };
const post = async (url, body) => { const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify(body) }); return { status: r.status, json: await r.json().catch(() => null) }; };

// 0. What the OLD build returned to an agent (no previewUrl).
const oldBuild = await post(`${OLD}/api/mcp`, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'start_platform', arguments: { name: 'Orbit Ledger', industry: 'saas' } } });
const oldText = oldBuild.json?.result?.content?.[0]?.text ?? '';
out.steps.push({ step: 'OLD build start_platform', http: oldBuild.status, hasPreviewUrl: oldText.includes('previewUrl'), keys: Object.keys(JSON.parse(oldText || '{}')) });

// 1. The agent builds over MCP on the fixed build, with no credentials.
const build = await post(`${NEW}/api/mcp`, { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'start_platform', arguments: { name: 'Orbit Ledger', tagline: 'Close the books before the coffee gets cold.', industry: 'saas', accent: '#3f7cf5', mode: 'dark' } } });
const payload = JSON.parse(build.json?.result?.content?.[0]?.text ?? '{}');
out.steps.push({ step: 'NEW build start_platform', http: build.status, projectId: payload.projectId, nodes: payload.nodes, screens: payload.screens, previewUrl: payload.previewUrl });
const { projectId, projectKey, previewUrl } = payload;

const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
// 2. BEFORE: a cold browser on the old build - the project is nowhere, and there is no share link.
const p1 = await b.newPage(); await p1.setViewport({ width: 1440, height: 900 });
await p1.goto(OLD + '/', { waitUntil: 'networkidle2' }); await new Promise(r => setTimeout(r, 800));
await p1.screenshot({ path: '/downloads/share-before-home.png' });
out.steps.push({ step: 'OLD editor home', projectsInUI: await p1.evaluate(() => document.body.innerText.includes('Orbit Ledger')) });
const p2 = await b.newPage(); await p2.setViewport({ width: 1440, height: 900 });
const oldShare = await p2.goto(`${OLD}/s/${projectId}`, { waitUntil: 'domcontentloaded' });
out.steps.push({ step: 'OLD share link', http: oldShare.status() });
await p2.screenshot({ path: '/downloads/share-before-link.png' });

// 3. AFTER: the link the agent hands over, in a cold browser with no key and no sign-in.
const p3 = await b.newPage(); await p3.setViewport({ width: 1440, height: 900 });
const share = await p3.goto(previewUrl, { waitUntil: 'networkidle2' }); await new Promise(r => setTimeout(r, 700));
out.steps.push({ step: 'NEW share link', http: share.status(), title: await p3.title() });
await p3.screenshot({ path: '/downloads/share-after-home.png', fullPage: false });
// Click the site's OWN nav link, not the preview bar: it must navigate like a real site.
const navClick = await p3.evaluate(() => { const a = [...document.querySelectorAll('a')].find(x => /^Pricing$/.test((x.textContent || '').trim())); if (!a) return 'no-link'; a.click(); return a.getAttribute('href'); });
await new Promise(r => setTimeout(r, 1200));
out.steps.push({ step: 'NEW share site nav click', href: navClick, url: p3.url() });
await p3.screenshot({ path: '/downloads/share-after-screen2.png' });
out.steps.push({ step: 'NEW share link screen switch', url: p3.url() });

// 4. AFTER: the same project adopted into the platform UI from a cold browser.
const p4 = await b.newPage(); await p4.setViewport({ width: 1440, height: 900 });
await p4.goto(NEW + '/', { waitUntil: 'networkidle2' }); await new Promise(r => setTimeout(r, 800));
await p4.screenshot({ path: '/downloads/share-after-empty.png' });
const before = await p4.evaluate(() => document.body.innerText.includes('Orbit Ledger'));
await p4.evaluate(() => { const btns = [...document.querySelectorAll('button')]; const b = btns.find(x => /Open with a code/i.test(x.textContent || '')); b?.click(); });
await new Promise(r => setTimeout(r, 300));
const input = await p4.$('input[aria-label="Connection code"]');
if (input) { await input.type(`${projectId}.${projectKey}`); await new Promise(r => setTimeout(r, 150)); }
await p4.screenshot({ path: '/downloads/share-after-code.png' });
await p4.evaluate(() => { const btns = [...document.querySelectorAll('button')]; const b = btns.find(x => /Open project/i.test(x.textContent || '')); b?.click(); });
await new Promise(r => setTimeout(r, 2500));
const after = await p4.evaluate(() => document.body.innerText.includes('Orbit Ledger'));
await p4.screenshot({ path: '/downloads/share-after-editor.png' });
out.steps.push({ step: 'NEW editor adopt', before, after, url: p4.url() });
await b.close();
console.log(JSON.stringify(out, null, 1));
