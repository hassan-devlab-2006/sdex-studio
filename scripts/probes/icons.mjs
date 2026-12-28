import pptr from 'puppeteer-core';
import fs from 'node:fs/promises';

const X_MARK = (color, width = 25, shadow = '#08080b') => `
  <path d="M150 40 L62 160" stroke="${shadow}" stroke-width="${width + 5}" stroke-linecap="butt" fill="none" transform="translate(6 4)"/>
  <path d="M50 36 L140 160" stroke="${shadow}" stroke-width="${width + 5}" stroke-linecap="butt" fill="none"/>
  <path d="M150 40 L62 160" stroke="${color}" stroke-width="${width}" stroke-linecap="butt" fill="none" transform="translate(6 4)"/>
  <path d="M50 36 L140 160" stroke="${color}" stroke-width="${width}" stroke-linecap="butt" fill="none"/>`;

// A: flat mark, solid dark rounded square, single flat colour.
const A = `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
  <rect width="200" height="200" rx="44" fill="#14141a"/>
  ${X_MARK('#f2f2f5')}
</svg>`;

// B: accent mark on near-black with a subtle edge, no shadow noise.
const B = `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
  <rect width="200" height="200" rx="44" fill="#0a0a0c"/>
  <rect x="1.5" y="1.5" width="197" height="197" rx="42.5" fill="none" stroke="#ffffff" stroke-opacity="0.10" stroke-width="3"/>
  ${X_MARK('#5eead4', 24, '#0a0a0c')}
</svg>`;

// C: bold geometric monogram. Thick bars, squared ends, a cut-corner plate so the silhouette
// itself is different from A and B at 16px, and a single dark notch at the crossing.
const C = `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
  <path d="M44 4 H156 L196 44 V156 L156 196 H44 L4 156 V44 Z" fill="#101015"/>
  <path d="M50 34 L150 166" stroke="#f4f4f7" stroke-width="40" stroke-linecap="butt" fill="none"/>
  <path d="M150 34 L50 166" stroke="#f4f4f7" stroke-width="40" stroke-linecap="butt" fill="none"/>
  <path d="M84 100 H116" stroke="#101015" stroke-width="16" stroke-linecap="butt" fill="none"/>
</svg>`;

const icons = { a: A, b: B, c: C };
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();

for (const [key, svg] of Object.entries(icons)) {
  for (const size of [256, 48]) {
    await p.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
    await p.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
    await p.screenshot({ path: `/downloads/icon-${key}-${size}.png`, omitBackground: true });
  }
}

// Desktop context: ours among ordinary app icons, at the size a taskbar actually shows them.
const tile = (fill, glyph) => `<div style="width:64px;height:64px;border-radius:14px;background:${fill};display:flex;align-items:center;justify-content:center;color:#fff;font:600 26px system-ui">${glyph}</div>`;
const ours = (svg) => `<div style="width:64px;height:64px">${svg.replace('<svg ', '<svg width="64" height="64" ')}</div>`;
const dock = `<div style="position:absolute;left:50%;bottom:28px;transform:translateX(-50%);display:flex;gap:14px;padding:12px 16px;border-radius:20px;background:rgba(18,18,22,0.82);border:1px solid rgba(255,255,255,0.08);backdrop-filter:blur(12px)">
  ${tile('#2f6fed','✉')}${tile('#1f9d55','◎')}${ours(A)}${tile('#d9822b','▲')}${tile('#7c4dff','✦')}${ours(B)}${ours(C)}
</div>`;
await p.setViewport({ width: 1200, height: 760, deviceScaleFactor: 1 });
await p.setContent(`<html><body style="margin:0;width:1200px;height:760px;background:radial-gradient(120% 90% at 20% 10%, #1b2740 0%, #0d1119 45%, #06070a 100%);font-family:system-ui;position:relative">
  <div style="position:absolute;left:60px;top:52px;color:#e8ecf5;font:600 20px system-ui">Desktop, 64px icons</div>
  <div style="position:absolute;left:60px;top:86px;color:#8b93a7;font:400 14px system-ui">left to right: two ordinary apps, direction A, ordinary app, ordinary app, directions B and C</div>
  ${dock}
</body></html>`);
await p.screenshot({ path: '/downloads/icon-desktop-context.png' });
await b.close();
