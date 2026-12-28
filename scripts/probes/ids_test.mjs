import pptr from 'puppeteer-core';
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1600, height: 950 });
const sl = (ms) => new Promise(r => setTimeout(r, ms));
await p.goto('http://localhost:3000/', { waitUntil: 'networkidle2' }); await sl(2500);
await p.evaluate(() => { const el = [...document.querySelectorAll('button')].find(e => /^start building$/i.test((e.innerText||'').trim())); if (el) el.click(); });
await sl(1500);
// seed three projects that share one id, the way the QA sweep found them
const before = await p.evaluate(() => {
  const key = Object.keys(localStorage).find((k) => k.includes("projects") && !k.endsWith(".ui") && Array.isArray(JSON.parse(localStorage.getItem(k) || "null")));
  const list = key ? JSON.parse(localStorage.getItem(key) || "[]") : [];
  const base = list.length ? list : [];
  const seed = base.length ? base : [{ id: "proj_seed", name: "Seed", ast: { id: "page", type: "Page", name: "Page", props: {}, style: {}, children: [] } }];
  const three = ["Alpha", "Beta", "Gamma"].map((name, i) => ({ ...JSON.parse(JSON.stringify(seed[0])), id: "proj_dup", name }));
  localStorage.setItem(key || "forge.projects.v1", JSON.stringify([...three, ...base.filter((x) => x.id !== "proj_dup")]));
  return JSON.parse(localStorage.getItem(key || "forge.projects.v1")).map((x) => `${x.id} ${x.name}`);
});
await p.screenshot({ path: '/downloads/ids-1-before.png' });
await p.reload({ waitUntil: 'networkidle2' }); await sl(3000);
await p.screenshot({ path: '/downloads/ids-2-after-load.png' });
await p.keyboard.down('Control'); await p.keyboard.press('KeyS'); await p.keyboard.up('Control');
await sl(2500);
const after = await p.evaluate(() => {
  const key = Object.keys(localStorage).find((k) => k.includes("projects") && !k.endsWith(".ui") && Array.isArray(JSON.parse(localStorage.getItem(k) || "null")));
  return JSON.parse(localStorage.getItem(key) || "[]").map((x) => `${x.id} ${x.name}`);
});
await p.screenshot({ path: '/downloads/ids-3-after-save.png' });
console.log("BEFORE:", JSON.stringify(before));
console.log("AFTER :", JSON.stringify(after));
console.log("unique ids after:", new Set(after.map((x) => x.split(" ")[0])).size, "of", after.length);
await b.close();
