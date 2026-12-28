/**
 * Captures the shell at full size for the defect review: one shot of the whole window, plus
 * close-ups of the corners the review called out. Same state every run, so before and after
 * are comparable.
 *
 * Usage: node defects.mjs <prefix> [url]
 */
import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const prefix = process.argv[2] || 'defect';
const url = process.argv[3] || process.env.FORGE_URL || 'http://localhost:3100';
const b = await pptr.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, url))) { console.log('NOEDITOR'); await b.close(); process.exit(1); }
await sl(3000);

// Select a block so the properties panel is showing what a person would be looking at.
await p.evaluate(() => {
  const el = [...document.querySelectorAll('[data-forge-id]')].find((e) => e.getAttribute('data-forge-type') === 'Text' && (e.innerText || '').trim() === 'Claude');
  el?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
});
await sl(900);

await p.screenshot({ path: `/downloads/${prefix}-shell.png`, clip: { x: 0, y: 0, width: 1920, height: 1080 }, captureBeyondViewport: true });

const corners = {
  'top-left': { x: 0, y: 0, width: 520, height: 120 },
  'top-right': { x: 1400, y: 0, width: 520, height: 120 },
  'bottom-left': { x: 0, y: 940, width: 640, height: 140 },
  'bottom-center': { x: 620, y: 960, width: 700, height: 120 },
  'panel': { x: 1560, y: 120, width: 360, height: 620 },
};
for (const [name, clip] of Object.entries(corners)) {
  await p.screenshot({ path: `/downloads/${prefix}-${name}.png`, clip });
}
const issues = await p.evaluate(() => {
  const txt = document.body.innerText;
  return { issueBadge: (txt.match(/\d+ Issues?/g) || []).join(','), tips: [...document.querySelectorAll('[role="tooltip"], .forge-tip')].map((e) => e.textContent).slice(0, 5) };
});
console.log('STATE', JSON.stringify(issues));
await b.close();
