import pptr from 'puppeteer-core';

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = process.argv[2] || 'http://localhost:3210';
const FOLDER = process.argv[3] || '';
const REPO = process.argv[4] || 'https://github.com/sindresorhus/p-limit';

const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080 });
const say = (...a) => console.log(...a);

const text = (sel) => p.evaluate((s) => document.querySelector(s)?.innerText ?? null, sel);
const exists = (sel) => p.evaluate((s) => Boolean(document.querySelector(s)), sel);
const clickSel = (sel) => p.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; el.click(); return true; }, sel);
const clickText = (re) => p.evaluate((src) => { const el = [...document.querySelectorAll('button')].find((e) => new RegExp(src, 'i').test((e.innerText || '').trim())); if (!el) return false; el.click(); return true; }, re);
const waitFor = async (sel, ms = 90000) => { const until = Date.now() + ms; while (Date.now() < until) { if (await exists(sel)) return true; await sl(500); } return false; };

try {
  await p.goto(BASE + '/', { waitUntil: 'networkidle2' });
  await sl(5000);
  say('editor url', p.url());
  say('import button on screen:', await exists('[data-testid="import-project"]'));

  await clickSel('[data-testid="import-project"]');
  await sl(700);
  say('dialog open:', await exists('[data-testid="import-dialog"]'));
  say('dialog words:', (await text('[data-testid="import-dialog"]'))?.replace(/\n+/g, ' | ').slice(0, 220));

  // 1. a repository URL, the path a user with no project takes
  await p.type('[data-testid="import-url"]', REPO);
  say('clicked Clone:', await clickText('^clone$'));
  await sl(600);
  say('busy line:', await text('[data-testid="import-busy"]'));
  const cloned = await waitFor('[data-testid="import-done"]', 120000);
  say('clone finished:', cloned);
  say('done line:', (await text('[data-testid="import-done"]'))?.replace(/\n+/g, ' | '));

  // 2. read the files it brought in
  say('clicked Browse files:', await clickSel('[data-testid="import-browse"]'));
  const browser = await waitFor('[data-testid="import-browser"]', 15000);
  say('file browser open:', browser);
  await sl(1500);
  const tree = await p.evaluate(() => [...document.querySelectorAll('[data-testid="import-file"]')].map((e) => e.textContent));
  say('files in the tree:', tree.length, tree.slice(0, 12).join(', '));
  const header = await p.evaluate(() => document.querySelector('[data-testid="import-browser"]')?.innerText.split('\n').slice(0, 3).join(' | '));
  say('browser header:', header);

  const picked = await p.evaluate(() => { const el = [...document.querySelectorAll('[data-testid="import-file"]')].find((e) => /readme\.md$/i.test(e.textContent || '')) ?? document.querySelector('[data-testid="import-file"]'); if (!el) return null; el.click(); return el.textContent; });
  say('opened file:', picked);
  await sl(2500);
  const shown = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-testid="import-browser"] tbody tr')];
    return { rows: rows.length, first: rows.slice(0, 6).map((r) => r.innerText.replace(/\n/g, ' ')) };
  });
  say('lines on screen:', shown.rows);
  say('first lines:', JSON.stringify(shown.first));
  say('read error shown:', await text('[data-testid="import-browser-error"]'));
  await p.screenshot({ path: '/downloads/import-browse.png' });

  await clickSel('[data-testid="import-browser-close"]');
  await sl(800);
  say('browser closed:', !(await exists('[data-testid="import-browser"]')));

  // 3. a folder already on the machine
  if (FOLDER) {
    await p.evaluate((v) => { const el = document.querySelector('[data-testid="import-folder"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); }, FOLDER);
    await sl(400);
    say('clicked Open folder:', await clickText('^open folder$'));
    const folderDone = await waitFor('[data-testid="import-done"]', 120000);
    say('folder import finished:', folderDone);
    say('done line:', (await text('[data-testid="import-done"]'))?.replace(/\n+/g, ' | '));
    await clickSel('[data-testid="import-browse"]');
    await waitFor('[data-testid="import-browser"]', 15000);
    await sl(2000);
    say('folder tree files:', await p.evaluate(() => document.querySelectorAll('[data-testid="import-file"]').length));
    say('folder header:', await p.evaluate(() => document.querySelector('[data-testid="import-browser"]')?.innerText.split('\n').slice(0, 2).join(' | ')));
    await p.screenshot({ path: '/downloads/import-folder.png' });
    await clickSel('[data-testid="import-browser-close"]');
    await sl(600);
  }

  // 4. what the dialog remembers
  await clickSel('[data-testid="import-project"]');
  await sl(1200);
  say('earlier list:', (await text('[data-testid="import-earlier"]'))?.replace(/\n+/g, ' | ') ?? 'none');
  await p.screenshot({ path: '/downloads/import-dialog.png' });
  say('done');
} catch (e) {
  say('FAILED', e.message);
} finally {
  await b.close();
}
