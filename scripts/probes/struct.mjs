import puppeteer from 'puppeteer-core';
import fs from 'fs';

const sites = JSON.parse(fs.readFileSync('/tmp/sites/list.json', 'utf8'));
const out = {};
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--lang=en-US'] });

async function grab(item) {
  const p = await b.newPage();
  await p.setViewport({ width: 1400, height: 900 });
  try {
    await p.goto(item.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await new Promise(r => setTimeout(r, 3500));
    const d = await p.evaluate(() => {
      const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
      const hs = [...document.querySelectorAll('h1,h2,h3')]
        .map(e => ({ t: clean(e.textContent), lvl: +e.tagName[1], top: Math.round(e.getBoundingClientRect().top + window.scrollY) }))
        .filter(x => x.t && x.t.length < 90 && x.top >= 0)
        .sort((a, c) => a.top - c.top)
        .map(x => `${'h' + x.lvl}: ${x.t}`);
      const navLinks = [...document.querySelectorAll('header a, nav a, [role=navigation] a')]
        .map(e => clean(e.textContent)).filter(t => t && t.length < 40);
      const landmarks = [...document.querySelectorAll('header,section,main > div,footer')]
        .slice(0, 40)
        .map(e => ({ tag: e.tagName.toLowerCase(), cls: clean(e.className).slice(0, 60), h: clean((e.querySelector('h1,h2,h3') || {}).textContent || '').slice(0, 80), top: Math.round(e.getBoundingClientRect().top + window.scrollY) }))
        .filter(x => x.top >= 0).sort((a, c) => a.top - c.top);
      return { title: document.title, headings: hs, nav: [...new Set(navLinks)].slice(0, 40), landmarks };
    });
    out[item.id] = d;
    console.log(item.id, 'ok', d.headings.length, 'headings,', d.nav.length, 'nav');
  } catch (e) {
    out[item.id] = { error: String(e).slice(0, 120) };
    console.log(item.id, 'ERR', String(e).slice(0, 80));
  } finally { await p.close(); }
}

let i = 0;
await Promise.all(Array.from({ length: 5 }, async () => { while (i < sites.length) { const k = sites[i++]; await grab(k); } }));
await b.close();
fs.writeFileSync('/tmp/sites/struct.json', JSON.stringify(out, null, 1));
console.log('done', Object.keys(out).length);
