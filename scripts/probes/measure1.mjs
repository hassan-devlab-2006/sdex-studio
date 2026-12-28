import fs from 'node:fs';
import pptr from 'puppeteer-core';
const code = fs.readFileSync('/tmp/last-code.txt', 'utf8').trim();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
await p.goto('https://sdex-studio.vercel.app/', { waitUntil: 'networkidle2' });
await sleep(1200);
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>/Start building/i.test(y.textContent||'')); if(el) el.click(); });
await sleep(600);
const home = await p.evaluate(() => {
  const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; };
  const txt = (s) => [...document.querySelectorAll('h1,h2,h3,p,div,span,button')].find(e => (e.textContent||'').trim() === s);
  const tabs = [...document.querySelectorAll('[role="tab"],button')].filter(e => /^Projects\s*0?$/.test((e.textContent||'').trim()));
  return {
    heading: R(txt('Projects')),
    tabProjects: R(tabs[0]),
    tabTemplates: R([...document.querySelectorAll('[role="tab"],button')].find(e => /^Templates/.test((e.textContent||'').trim()))),
    openCode: R([...document.querySelectorAll('button')].find(e => /Open with a code/.test(e.textContent||''))),
    emptyTitle: R(txt('No projects yet')),
    browse: R([...document.querySelectorAll('button')].find(e => /Browse templates/.test(e.textContent||''))),
    main: R(document.querySelector('main')),
  };
});
console.log('HOME', JSON.stringify(home));
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>/Open with a code/i.test(y.textContent||'')); if(el) el.click(); });
await sleep(400);
const i = await p.$('input[aria-label="Connection code"]'); if (i) await i.type(code);
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>/Open project/i.test(y.textContent||'')); if(el) el.click(); });
await sleep(2600);
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>/Start building/i.test(y.textContent||'')); if(el) el.click(); });
await sleep(1500);
await p.keyboard.press('Escape'); await sleep(500);
const panel = await p.evaluate(() => {
  const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; };
  const props = document.querySelector('aside[aria-label="Properties"]');
  const labels = [...props.querySelectorAll('div')].filter(e => /^(Width|Height|Layout|Flow|Inner space|Size)$/.test((e.textContent||'').trim()) && e.children.length === 0);
  const groups = [...props.querySelectorAll('section > button')].map(e => { const sp = e.querySelector('span:nth-child(2)'); const cs = sp ? getComputedStyle(sp) : null; return { t: (e.textContent||'').trim().slice(0,14), h: R(e), fs: cs && cs.fontSize, tt: cs && cs.textTransform }; });
  const inputs = [...props.querySelectorAll('input,select')].slice(0, 6).map(e => R(e));
  const build = document.querySelector('aside[aria-label="Project controls"]');
  const bsec = [...build.querySelectorAll('button[aria-expanded]')].slice(0,3).map(e => { const cs = getComputedStyle(e); return { t: (e.textContent||'').trim().slice(0,16), h: R(e), fs: cs.fontSize, tt: cs.textTransform }; });
  return { propsGroups: groups, propLabels: labels.map(R), inputs, buildSections: bsec };
});
console.log('PANEL', JSON.stringify(panel));
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>(y.textContent||'').trim()==='Theme'); if(el) el.click(); });
await sleep(700);
const theme = await p.evaluate(() => {
  const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; };
  const grid = document.querySelector('[data-testid="palettes"]');
  const tiles = grid ? [...grid.querySelectorAll('button')].map(R) : [];
  const styles = [...document.querySelectorAll('label')].filter(e => /Canvas|Surface alt|On accent/.test(e.textContent||''));
  const rowParts = styles.map(e => ({ label: (e.textContent||'').trim().slice(0,12), rect: R(e), kids: [...e.children].map(k => [k.tagName, R(k)]) }));
  const fontSel = document.querySelector('select[aria-label="Theme font"]');
  const radius = [...document.querySelectorAll('input')].find(e => (e.value||'') === '10px');
  const cols = document.querySelector('[data-testid="project-colors"]');
  const sw = cols ? [...cols.children].map(R) : [];
  const rep = [...document.querySelectorAll('button')].find(e => /Replace everywhere/.test(e.textContent||''));
  const scroller = rep ? rep.closest('div[class*="overflow-y-auto"]') : null;
  return { tiles, rowParts, fontSel: R(fontSel), radius: R(radius), swatches: sw.slice(0, 10), replace: R(rep), scroller: R(scroller), search: R(document.querySelector('input[aria-label="Search pieces and layers"]')) };
});
console.log('THEME', JSON.stringify(theme));
await b.close(); console.log('done');
