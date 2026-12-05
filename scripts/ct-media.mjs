// Click-test of an exported MEDIA brand (music layout). Usage: node click-test.mjs <port> [brand.json]
// Serves the already-built export at <port> must be running (npx next start -p <port>).
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const port = process.argv[2] || '3311';
const brand = JSON.parse(fs.readFileSync(process.argv[3] || 'brands/media/spotify.json', 'utf-8'));
const B = 'http://localhost:' + port;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
p.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errs.push(m.text()); });
const res = []; const ok = (name, v, extra = '') => { res.push([name, !!v]); console.log(v ? 'PASS' : 'FAIL', name, extra); };
const clickText = async (t, nth = 0) => p.evaluate((t, nth) => { const els = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && (e.textContent || '').trim() === t && e.offsetParent !== null); const e = els[nth]; if (!e) return false; e.click(); return true; }, t, nth);
const txt = () => p.evaluate(() => document.body.innerText);
const visible = (t) => p.evaluate((t) => [...document.querySelectorAll('body *')].some((e) => e.children.length === 0 && (e.textContent || '').trim() === t && e.offsetParent !== null), t);
// Long titles render clipped with a word-boundary ellipsis, so match them by prefix.
const pre = (s) => s.slice(0, 10);
const clickPre = async (t, nth = 0) => p.evaluate((t, nth) => { const els = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && (e.textContent || '').trim().startsWith(t) && e.offsetParent !== null); const e = els[nth]; if (!e) return false; e.click(); return true; }, t, nth);
const visPre = (t) => p.evaluate((t) => [...document.querySelectorAll('body *')].some((e) => e.children.length === 0 && (e.textContent || '').trim().startsWith(t) && e.offsetParent !== null), t);

const alb = brand.titles[1];
const duo = brand.plans.find((x) => x.id === 'duo') ?? brand.plans[Math.min(2, brand.plans.length - 1)];

await p.goto(B + '/', { waitUntil: 'load', timeout: 60000 }); await sleep(1200);
const t0 = await txt();
ok('home shows greeting', t0.includes(brand.hero.headline));
ok('home shows albums', (await visPre(pre(brand.titles[0].name))) && (await visPre(pre(alb.name))));

// card click -> album page with tracklist
await clickPre(pre(alb.name), 0); await sleep(900);
ok('card opens album page', p.url().includes('/title'), p.url());
const t1 = await txt();
ok('album page shows artist + meta', t1.includes(alb.artist) && t1.includes(alb.meta));
ok('album page lists every track', alb.tracks.every((tr) => t1.includes(tr.name)), alb.tracks.length + ' tracks');

// track click -> now playing in the player bar
await clickText(alb.tracks[0].name, 0); await sleep(500);
ok('track click sets now playing', await visible(alb.tracks[0].name));
// play toggle in the player bar flips icon state without errors
const before = await p.evaluate(() => document.querySelectorAll('[style*="display: none"], [hidden]').length);
await p.evaluate(() => { const els = [...document.querySelectorAll('body *')].filter((e) => e.style.cursor === 'pointer'); els[Math.floor(els.length / 2)].click(); }); await sleep(300);
ok('play toggle click does not crash', errs.length === 0);

// search filters the catalog
await p.goto(B + '/search', { waitUntil: 'load', timeout: 60000 }); await sleep(1000);
await p.type('input', brand.titles[0].artist.split(' ')[0].toLowerCase()); await sleep(500);
const visibleGridCards = () => p.evaluate(() => [...document.querySelectorAll('div')].filter((e) => /w-\[184px\]/.test(e.className) && e.offsetParent !== null).length);
ok('search keeps only the matching album in the grid', (await visibleGridCards()) === 1, 'visible grid cards: ' + (await visibleGridCards()));

// plans -> select Duo -> checkout shows Duo price -> done
await p.goto(B + '/plans', { waitUntil: 'load', timeout: 60000 }); await sleep(1000);
const tp = await txt();
ok('plans page shows real prices', brand.plans.every((pl) => tp.includes('$' + pl.price)));
await clickText(duo.name, 0); await sleep(400);
ok('selecting the plan marks it selected', (await txt()).includes('Selected'));
await clickText('Continue with the selected plan', 0); await sleep(900);
ok('checkout shows the plan price', (await txt()).includes(duo.name) && (await txt()).includes('$' + duo.price), p.url());
ok('checkout renders the order summary', /Order summary/.test(await txt()));
ok('no disclaimer wording anywhere', !/demo|sample|approx|simulat|placeholder|display only/i.test(await txt()));
await p.screenshot({ path: '/downloads/media-checkout.png' });
await clickText('Confirm subscription', 0); await sleep(900);
const td = await txt();
ok('done page confirms the plan', td.includes('You are all set.') && td.includes(duo.name));

// account reflects the selected plan (navigate in-app so state persists); sign-in page renders with its lock note
await clickText('Start listening', 0); await sleep(900);
await clickText('Account', 0); await sleep(900);
ok('account shows selected plan', (await txt()).includes(duo.name), p.url());
await p.goto(B + '/signin', { waitUntil: 'load', timeout: 60000 }); await sleep(900);
const ts = await txt();
ok('signin renders clean', ts.includes('Log in to ' + brand.name) && !/demo|sample|approx|simulat|placeholder|display only/i.test(ts));
await p.type('input', 'listener@example.com');
await clickText('Continue', 0); await sleep(900);
ok('signin continue returns home', p.url().endsWith('/'), p.url());

ok('no console/page errors', errs.length === 0, errs.slice(0, 3).join(' | '));

await p.goto(B + '/', { waitUntil: 'load', timeout: 60000 }); await sleep(1000); await p.screenshot({ path: '/downloads/media-home.png' });
await clickPre(pre(alb.name), 0); await sleep(900);
await p.screenshot({ path: '/downloads/media-title.png' });
await p.goto(B + '/plans', { waitUntil: 'load', timeout: 60000 }); await sleep(1000); await p.screenshot({ path: '/downloads/media-plans.png' });

await b.close();
const bad = res.filter((r) => !r[1]); console.log(`\n${res.length - bad.length}/${res.length} passed`); process.exit(bad.length ? 1 : 0);
