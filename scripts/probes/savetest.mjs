import pptr from 'puppeteer-core';
const sl = (ms) => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 950 });
const mc = async (src) => {
  const box = await p.evaluate((s) => { const el = new Function(s)(); if (!el) return null; el.scrollIntoView({block:'center'}); const r = el.getBoundingClientRect(); return { x: r.left + Math.min(r.width/2, 200), y: r.top + Math.min(r.height/2, 100) }; }, src);
  if (!box) return null; await p.mouse.click(box.x, box.y); return true;
};
const state = () => p.evaluate(() => { const e = document.querySelector('[data-testid="save-state"]'); return e ? { attr: e.getAttribute('data-state'), text: (e.innerText||'').trim() } : null; });
await p.goto('http://localhost:3000/', { waitUntil: 'networkidle2' }); await sl(3500);
await mc(`return [...document.querySelectorAll('button')].find(e => /^start building$/i.test((e.innerText||'').trim()))`); await sl(1200);
await mc(`return [...document.querySelectorAll('nav[aria-label="Sections"] button')].find(e => /^templates/i.test((e.innerText||'').trim()))`); await sl(1500);
await mc(`return [...document.querySelectorAll('div[role="button"]')].filter(e => e.getBoundingClientRect().width > 200)[0]`); await sl(6000);
console.log('after open:', JSON.stringify(await state()));
// make an edit: insert a Navbar section from the build panel
await mc(`return [...document.querySelectorAll('button')].find(e => /^navbar$/i.test((e.innerText||'').trim()))`);
await sl(1500);
console.log('after edit:', JSON.stringify(await state()));
await p.screenshot({ path: '/downloads/save-1-unsaved.png' });
// save
await mc(`return document.querySelector('[data-testid="save-btn"]')`);
await sl(1500);
console.log('after save:', JSON.stringify(await state()));
const stored = await p.evaluate(() => { const k = Object.keys(localStorage).find(x => x.includes('.projects.v1')); return k ? { key: k, bytes: (localStorage.getItem(k) || '').length } : null; });
console.log('storage:', JSON.stringify(stored));
await p.screenshot({ path: '/downloads/save-2-saved.png' });
// reload and confirm it is still there
await p.reload({ waitUntil: 'networkidle2' }); await sl(3500);
console.log('after reload:', JSON.stringify(await state()), 'projects:', await p.evaluate(() => document.querySelectorAll('[data-preview-body]').length));
// now make storage refuse the write
await mc(`return [...document.querySelectorAll('button')].find(e => /^footer$/i.test((e.innerText||'').trim()))`); await sl(1200);
await p.evaluate(() => { window.localStorage.setItem = () => { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; }; });
await mc(`return document.querySelector('[data-testid="save-btn"]')`); await sl(1500);
console.log('after failed save:', JSON.stringify(await state()));
await p.screenshot({ path: '/downloads/save-3-failed.png' });
await b.close();
