import pptr from 'puppeteer-core';
const sl = (ms) => new Promise(r => setTimeout(r, ms));
export async function openEditor(p, BASE) {
  const visible = (sel) => p.evaluate((s) => { const el = document.querySelector(s); return Boolean(el && el.offsetParent !== null && el.getBoundingClientRect().height > 0); }, sel);
  await p.goto(BASE + '/', { waitUntil: 'networkidle2' });
  await sl(4000);
  const clickText = async (re) => {
    const box = await p.evaluate((src) => { const el = new Function(src)(); if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, `return [...document.querySelectorAll('button')].find(e => ${re}.test((e.innerText||'').trim()))`);
    if (!box) return false; await p.mouse.click(box.x, box.y); return true;
  };
  await clickText('/^start building$/i');
  await sl(2500);
  await clickText('/^templates/i');
  await sl(2500);
  for (let a = 0; a < 4; a++) {
    const box = await p.evaluate((i) => {
      const cards = [...document.querySelectorAll('div[role="button"], button')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 220 && r.height > 150 && r.top > 100; });
      const el = cards[i];
      if (!el) return null;
      el.scrollIntoView({ block: 'center' });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 90) };
    }, a);
    if (!box) break;
    await p.mouse.click(box.x, box.y);
    for (let i = 0; i < 20; i++) { await sl(500); if (await visible('[data-testid="try-toggle"]')) return true; }
  }
  return false;
}
