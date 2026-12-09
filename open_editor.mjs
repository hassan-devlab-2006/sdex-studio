import pptr from 'puppeteer-core';
import fs from 'node:fs';
const sl = (ms) => new Promise((r) => setTimeout(r, ms));

// A CI job that fails with "no editor" tells nobody anything. Every failure here names the step it
// died on, the URL it was looking at, the buttons that were actually on screen, the console errors,
// and leaves a screenshot and a JSON report next to it for the workflow to upload.
export async function openEditor(p, BASE) {
  const trail = [];
  const logs = [];
  p.on('console', (m) => {
    if (m.type() === 'error') logs.push(`console: ${String(m.text()).slice(0, 200)}`);
  });
  p.on('pageerror', (e) => logs.push(`pageerror: ${String(e?.message ?? e).slice(0, 200)}`));

  const visible = (sel) => p.evaluate((s) => {
    return [...document.querySelectorAll(s)].some((el) => {
      const style = window.getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return Boolean(el.getClientRects().length && style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0);
    });
  }, sel);

  const fail = async (step) => {
    const info = await p
      .evaluate(() => ({
        url: location.href,
        title: document.title,
        buttons: [...document.querySelectorAll('button')].map((b) => (b.innerText || '').trim()).filter(Boolean).slice(0, 40),
        forgeNodes: document.querySelectorAll('[data-forge-id]').length,
        body: (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 400),
      }))
      .catch(() => null);
    fs.writeFileSync('open-editor-failure.json', JSON.stringify({ base: BASE, step, trail, logs, page: info }, null, 1));
    await p.screenshot({ path: 'open-editor-failure.png' }).catch(() => {});
    console.log(`NO EDITOR at step "${step}"`);
    console.log(`URL ${info?.url ?? '(unknown)'} title ${JSON.stringify(info?.title ?? '')}`);
    console.log(`BUTTONS ${JSON.stringify(info?.buttons ?? [])}`);
    console.log(`BODY ${JSON.stringify(info?.body ?? '')}`);
    console.log(`TRAIL ${trail.join(' -> ') || '(nothing yet)'}`);
    for (const line of logs.slice(-10)) console.log(line);
    console.log('WROTE open-editor-failure.json and open-editor-failure.png');
    return false;
  };

  try {
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle2', timeout: 60000 });
  } catch (error) {
    trail.push(`load: ${String(error.message).slice(0, 120)}`);
    return await fail('load');
  }
  trail.push('load: ok');

  const clickText = async (re, label) => {
    const box = await p.evaluate((src) => {
      const el = new Function(src)();
      if (!el) return null;
      el.scrollIntoView({ block: 'center' });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, `return [...document.querySelectorAll('button')].find(e => ${re}.test((e.innerText||'').trim()))`);
    if (!box) {
      trail.push(`${label}: not found`);
      return false;
    }
    await p.mouse.click(box.x, box.y);
    trail.push(`${label}: clicked`);
    return true;
  };

  // The entry screen can take a moment to paint on a cold runner, so wait for it before clicking.
  let ready = false;
  for (let i = 0; i < 20; i++) {
    if (await visible('[data-testid="try-toggle"]')) {
      trail.push('already in editor');
      ready = true;
      break;
    }
    // The label carries a trailing arrow ("Start building\n→"), so match its start, not its whole text.
    const entry = await p.evaluate(() => [...document.querySelectorAll('button')].some((e) => /^start building/i.test((e.innerText || '').trim())));
    if (entry) break;
    await sl(500);
  }
  if (!ready) {
    // The entry screen asks for a name before its button enables, and a fresh CI profile has none,
    // so the probe sits on a disabled button forever and calls it "no editor". Fill it, then go.
    const field = await p.$('[data-testid="entry-name"]');
    if (field) {
      const filled = await p.evaluate((el) => el.value, field);
      if (!String(filled).trim()) {
        await field.click();
        await p.keyboard.type('CI');
        trail.push('name: filled');
      }
    }
    const startBox = await p.$('[data-testid="entry-start"]');
    if (startBox) {
      await startBox.click();
      trail.push('start building: clicked by test id');
    } else if (!(await clickText('/^start building/i', 'start building'))) {
      return await fail('start building');
    }
    await sl(2500);
  }

  if (!ready) {
    // A first visit opens the welcome notice over the home screen, and nothing under it is clickable
    // until it is dismissed. A CI profile is always a first visit.
    const dismissed = await p.evaluate(() => {
      const dialog = document.querySelector('[role="dialog"]');
      if (!dialog) return 'none';
      const btn = [...dialog.querySelectorAll('button')].find((e) => /^start building/i.test((e.innerText || '').trim()));
      if (!btn) return 'stuck';
      btn.click();
      return 'dismissed';
    });
    trail.push(`welcome notice: ${dismissed}`);
    if (dismissed === 'stuck') return await fail('welcome notice had no dismiss button');
    await sl(1200);

    const tabbed = await p.evaluate(() => {
      const btn = [...document.querySelectorAll('nav[aria-label="Sections"] button')].find((e) => /^templates/i.test((e.innerText || '').trim()));
      if (!btn) return false;
      btn.click();
      return true;
    });
    if (!tabbed) return await fail('templates tab');
    trail.push('templates tab: clicked');
    await sl(2000);
    // The template grid has no test ids of its own: its cards are the only div[role="button"]
    // with tabindex that are not project cards. Prefer the Claude template, because perf.mjs drags
    // the Text node it contains.
    let card = null;
    for (let i = 0; i < 30; i++) {
      card = await p.evaluate(() => {
        const cards = [...document.querySelectorAll('button[data-testid="asset-item"]')];
        const el = cards.find((e) => /claude/i.test(e.innerText || '')) ?? cards[0];
        if (!el) return null;
        el.scrollIntoView({ block: 'center' });
        const r = el.getBoundingClientRect();
        if (r.width < 80 || r.height < 60) return null;
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, label: (el.innerText || '').split('\n')[0].slice(0, 40) };
      });
      if (card) break;
      await sl(500);
    }
    if (!card) {
      trail.push('template cards: none found');
      return await fail('template cards never appeared');
    }
    await p.mouse.click(card.x, card.y);
    trail.push(`template "${card.label}": clicked`);
    for (let i = 0; i < 24; i++) {
      await sl(500);
      if (await visible('[data-testid="try-toggle"]')) {
        trail.push('editor: visible');
        return true;
      }
    }
    trail.push('editor: not visible 12s after the template click');
  } else {
    trail.push('editor: visible');
    return true;
  }
  return await fail('editor never appeared after the template card');
}
