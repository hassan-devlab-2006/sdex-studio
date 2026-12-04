// Click-test of an exported MEDIA brand (video layout). Usage: node click-test-video.mjs <port> <brand.json> <shot-prefix>
// Serves the already-built export at <port> must be running (npx next start -p <port>).
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const port = process.argv[2] || '3312';
const brand = JSON.parse(fs.readFileSync(process.argv[3], 'utf-8'));
const shots = process.argv[4] || '/downloads/video';
const B = 'http://localhost:' + port;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
p.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errs.push(m.text()); });
const res = []; const ok = (name, v, extra = '') => { res.push([name, !!v]); console.log(v ? 'PASS' : 'FAIL', name, extra); };
const clickText = async (t, nth = 0) => p.evaluate((t, nth) => { const els = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && (e.textContent || '').trim() === t && e.offsetParent !== null); const e = els[nth]; if (!e) return false; e.click(); return true; }, t, nth);
const txt = () => p.evaluate(() => document.body.innerText);
const pre = (s) => s.slice(0, 10);
const clickPre = async (t, nth = 0) => p.evaluate((t, nth) => { const els = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && (e.textContent || '').trim().startsWith(t) && e.offsetParent !== null); const e = els[nth]; if (!e) return false; e.click(); return true; }, t, nth);
const visPre = (t) => p.evaluate((t) => [...document.querySelectorAll('body *')].some((e) => e.children.length === 0 && (e.textContent || '').trim().startsWith(t) && e.offsetParent !== null), t);

const feat = brand.titles[0];
const pick = brand.titles[1];
const plan = brand.plans.find((x) => x.hot) ?? brand.plans[0];

await p.goto(B + '/', { waitUntil: 'load', timeout: 60000 }); await sleep(1400);
const t0 = await txt();
ok('home billboard shows featured title', t0.includes(feat.name));
ok('home shows featured meta', t0.includes(feat.meta));
ok('home rails show other titles', await visPre(pre(pick.name)));

// rail card -> title page
await clickPre(pre(pick.name), 0); await sleep(1000);
ok('card opens title page', p.url().includes('/title'), p.url());
const t1 = await txt();
ok('title page shows meta + source line', t1.includes(pick.meta) && t1.includes(pick.artist));
ok('title page shows real synopsis', t1.includes(pick.desc.slice(0, 40)));

// play -> player
await clickText('Play', 0); await sleep(1000);
ok('play opens player', p.url().includes('/player'), p.url());
ok('player shows the title', (await txt()).includes(pick.name));
await clickText('Back', 0); await sleep(800);
ok('back returns to title page', p.url().includes('/title'), p.url());

// search filters the catalog
await p.goto(B + '/search', { waitUntil: 'load', timeout: 60000 }); await sleep(1100);
const other = brand.titles.find((t) => !t.name.toLowerCase().includes(feat.name.split(' ')[0].toLowerCase()));
await p.type('input', feat.name.split(' ')[0]); await sleep(600);
ok('search keeps the matching title', await visPre(pre(feat.name)));
ok('search hides non-matching titles', !(await visPre(pre(other.name))), other.name);

// plans -> checkout -> done
await p.goto(B + '/plans', { waitUntil: 'load', timeout: 60000 }); await sleep(1100);
const tp = await txt();
ok('plans page shows real prices', brand.plans.every((pl) => tp.includes('$' + pl.price)));
await clickText(plan.name, 0); await sleep(500);
ok('selecting the plan marks it selected', (await txt()).includes('Selected'));
await clickText('Continue with the selected plan', 0); await sleep(1000);
ok('checkout shows the plan and price', (await txt()).includes(plan.name) && (await txt()).includes('$' + plan.price), p.url());
ok('checkout renders the order summary', /Order summary/.test(await txt()));
ok('no disclaimer wording anywhere', !/demo|sample|approx|simulat|placeholder|display only/i.test(await txt()));
await p.screenshot({ path: shots + '-checkout.png' });
await clickText('Confirm subscription', 0); await sleep(1000);
const td = await txt();
ok('done page confirms the plan', td.includes('You are all set.') && td.includes(plan.name));
await clickText('Start watching', 0); await sleep(1000);
ok('start watching returns home', p.url().endsWith('/'), p.url());

// account reflects the selected plan (navigate in-app so state persists)
await clickText('Account', 0); await sleep(1000);
ok('account shows selected plan', (await txt()).includes(plan.name), p.url());

// sign-in renders clean and returns home
await p.goto(B + '/signin', { waitUntil: 'load', timeout: 60000 }); await sleep(1000);
const ts = await txt();
ok('signin renders clean', ts.includes('Log in to ' + brand.name) && !/demo|sample|approx|simulat|placeholder|display only/i.test(ts));
await p.type('input', 'viewer@example.com');
await clickText('Continue', 0); await sleep(900);
ok('signin continue returns home', p.url().endsWith('/'), p.url());

// render-check: hero text and buttons stay readable over the backdrop image
const heroCheck = await p.evaluate((HEROCTA, FEATNAME) => {
  const lum = (rgb) => { const m = rgb.match(/[0-9.]+/g).map(Number); const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const els = [...document.querySelectorAll('body *')];
  const leaf = (t) => els.find((e) => e.children.length === 0 && (e.textContent || '').trim() === t && e.offsetParent !== null);
  const cta = leaf(HEROCTA); const title = leaf(FEATNAME);
  const scrim = els.some((e) => /linear-gradient\(rgba\(0, 0, 0/.test(getComputedStyle(e).backgroundImage || ''));
  const cs = cta ? getComputedStyle(cta) : null;
  const btnRatio = cs ? ratio(cs.backgroundColor, cs.color) : 0;
  const solid = cs ? parseFloat(cs.opacity || '1') === 1 && !/rgba\([^)]*,\s*0(\.|\))/.test(cs.backgroundColor) : false;
  return { scrim, btnRatio: Math.round(btnRatio * 100) / 100, solid, btnBg: cs && cs.backgroundColor, btnFg: cs && cs.color, titleFound: !!title };
}, brand.hero.cta, feat.name);
await p.goto(B + '/', { waitUntil: 'load', timeout: 60000 }); await sleep(1200);
ok('hero has a scrim over the backdrop image', heroCheck.scrim);
ok('hero CTA is solid and >= 4.5:1 against its label', heroCheck.solid && heroCheck.btnRatio >= 4.5, heroCheck.btnBg + ' on ' + heroCheck.btnFg + ' = ' + heroCheck.btnRatio);
ok('no console/page errors', errs.length === 0, errs.slice(0, 3).join(' | '));

await p.goto(B + '/', { waitUntil: 'load', timeout: 60000 }); await sleep(1200); await p.screenshot({ path: shots + '-home.png' });
await clickPre(pre(pick.name), 0); await sleep(1000); await p.screenshot({ path: shots + '-title.png', fullPage: true }); { const tt = await txt(); ok('title page has details card + more-like-this row', tt.includes('Details') && (brand.titles.length < 2 || tt.includes('More like this'))); }
await p.goto(B + '/plans', { waitUntil: 'load', timeout: 60000 }); await sleep(1100); await p.screenshot({ path: shots + '-plans.png' });

await b.close();
const bad = res.filter((r) => !r[1]); console.log(`\n${res.length - bad.length}/${res.length} passed`); process.exit(bad.length ? 1 : 0);
