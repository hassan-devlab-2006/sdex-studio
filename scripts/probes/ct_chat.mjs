// Click-test of an exported chat brand (sample: Discord). Usage: node click-test.mjs <port>
import puppeteer from 'puppeteer-core';
const port = process.argv[2] || '3301'; const B = 'http://localhost:' + port;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
p.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errs.push(m.text()); });
const res = []; const ok = (name, v, extra) => { res.push([name, !!v]); console.log(v ? 'PASS' : 'FAIL', name, extra || ''); };
const clickText = async (t, nth) => p.evaluate((t, nth) => { const els = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && (e.textContent || '').trim() === t && e.offsetParent !== null); const e = els[nth || 0]; if (!e) return false; e.click(); return true; }, t, nth || 0);
const txt = () => p.evaluate(() => document.body.innerText);
const clickIcon = async (nth) => p.evaluate((nth) => { const els = [...document.querySelectorAll('body *')].filter((e) => e.style && e.style.cursor === 'pointer' && e.querySelector('svg') && !(e.textContent || '').trim() && e.offsetParent !== null); const e = els[nth || 0]; if (!e) return false; e.click(); return true; }, nth || 0);

// App shell: channels, switching, composer, members
await p.goto(B + '/app', { waitUntil: 'load', timeout: 60000 }); await sleep(1000);
let t = await txt();
ok('app shows channel list', /TEXT CHANNELS/.test(t) && /general/.test(t) && /announcements/.test(t));
ok('app shows first channel messages', /Welcome to the lounge/.test(t));
ok('members panel hidden by default', !/MEMBERS - 8/.test(t.replace(/\n/g, ' ')));
const before = t;
await clickText('announcements', 0); await sleep(300);
t = await txt();
ok('channel switch shows announcements topic', /News and updates from the team/.test(t) && !/Welcome to the lounge/.test(t));
await clickText('general', 0); await sleep(300);
ok('channel switch back shows general', /Welcome to the lounge/.test(await txt()));
// composer: type + Enter sends, bot replies, input clears
const input = '[aria-label="Message #general"]';
ok('composer input exists', await p.evaluate((s) => !!document.querySelector(s), input));
await p.click(input); await p.type(input, 'hello from the click test');
await p.keyboard.press('Enter'); await sleep(300);
t = await txt();
ok('sent message appears in feed', /hello from the click test/.test(t));
await sleep(800); t = await txt();
ok('reply arrives', /Got it\.|Noted, thanks\./.test(t));
ok('composer clears after send', (await p.evaluate((s) => document.querySelector(s).value, input)) === '');
// members toggle via users icon (first icon-only clickable inside the channel header row)
const toggled = await p.evaluate(() => {
  const topic = [...document.querySelectorAll('body *')].find((e) => e.children.length === 0 && (e.textContent || '').trim() === 'General chat and intros' && e.offsetParent !== null);
  if (!topic) return 'no topic';
  let r = topic.parentElement;
  while (r && r.querySelectorAll('svg').length < 2 && r.parentElement) r = r.parentElement;
  if (!r) return 'no header row';
  const svgs = [...r.querySelectorAll('svg')];
  svgs[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
  return 'clicked';
});
await sleep(300);
ok('users icon toggles members panel (' + toggled + ')', toggled === 'clicked' && /MEMBERS - 8/.test((await txt()).replace(/\n/g, ' ')));
// member avatars are real photos, not letter tiles; guest keeps initials
const av = await p.evaluate(() => {
  const memberPanelImgs = [...document.querySelectorAll('img')].filter((i) => i.src.includes('/brandimg/discord/avatars/') && i.complete && i.naturalWidth > 0).length;
  const letterTiles = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && /^[A-Z]{1,2}$/.test((e.textContent || '').trim()) && e.offsetParent !== null).map((e) => (e.textContent || '').trim());
  return { memberPanelImgs, letterTiles };
});
ok('member avatars are real photos', av.memberPanelImgs >= 8, 'imgs=' + av.memberPanelImgs);
ok('initials only on guest tile', av.letterTiles.every((x) => x === 'G' || x === 'GL'), JSON.stringify(av.letterTiles));
// channel search filters the list
await p.type('[aria-label="Search channels"]', 'clips'); await sleep(300);
t = await txt();
ok('channel search filters list', /clips-and-media/.test(t) && !/off-topic/.test(t));

// Marketing pages
await p.goto(B + '/', { waitUntil: 'load', timeout: 60000 }); await sleep(800);
t = await txt();
ok('home shows hero headline', /GROUP CHAT THAT/.test(t));
ok('home shows verified feature copy', /soundboard/.test(t));
await p.screenshot({ path: '/downloads/chat-home.png' });
await p.goto(B + '/explore', { waitUntil: 'load', timeout: 60000 }); await sleep(800);
t = await txt();
ok('explore shows real communities with counts', /Midjourney/.test(t) && /18,126,920 Members/.test(t) && /MINECRAFT/.test(t));
const imgs = await p.evaluate(() => [...document.querySelectorAll('img')].filter((i) => i.complete && i.naturalWidth > 0).length);
ok('explore images load', imgs >= 6, 'loaded=' + imgs);
await p.screenshot({ path: '/downloads/chat-explore.png' });
await p.type('[aria-label="Search communities"]', 'minecraft'); await sleep(300);
t = await txt();
ok('community search filters cards', /MINECRAFT/.test(t) && !/VALORANT/.test(t));
// Join button lives inside its own community card
ok('join button inside each card', await p.evaluate(() => {
  const joins = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && (e.textContent || '').trim() === 'Join' && e.offsetParent !== null);
  if (!joins.length) return false;
  return joins.every((j) => { let r = j.parentElement; while (r && !(r.textContent || '').includes('Members')) r = r.parentElement; return !!r; });
}));
// join -> app
await clickText('Join', 0); await sleep(800);
ok('join opens the app', p.url().includes('/app') && /general/.test(await txt()));
// plans
await p.goto(B + '/plans', { waitUntil: 'load', timeout: 60000 }); await sleep(800);
t = await txt();
ok('plans show real Nitro prices', /Nitro Basic/.test(t) && /\u00242\.99/.test(t) && /\u00249\.99/.test(t));
await p.screenshot({ path: '/downloads/chat-plans.png' });
await clickText('Subscribe', 0); await sleep(800);
t = await txt();
ok('subscribe reaches LOCKED login', p.url().includes('/login') && /Welcome back/.test(t) && /display-only/.test(t));
await p.screenshot({ path: '/downloads/chat-login.png' });
// download tabs
await p.goto(B + '/download', { waitUntil: 'load', timeout: 60000 }); await sleep(800);
await clickText('Linux', 0); await sleep(300);
ok('download platform switch', /deb, rpm and tar\.gz/.test(await txt()));
// app screenshot last
await p.goto(B + '/app', { waitUntil: 'load', timeout: 60000 }); await sleep(1000);
await p.screenshot({ path: '/downloads/chat-app.png' });
ok('no console/page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
const fails = res.filter((r) => !r[1]);
console.log(fails.length ? 'RESULT: ' + fails.length + ' FAIL' : 'RESULT: ALL ' + res.length + ' PASS');
await b.close();
process.exit(fails.length ? 1 : 0);
