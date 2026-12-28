import pptr from 'puppeteer-core';
import fs from 'node:fs';
const b64 = (f) => `data:image/png;base64,${fs.readFileSync('/downloads/' + f).toString('base64')}`;
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
const img = (f, s) => `<img src="${b64(f)}" width="${s}" height="${s}" style="display:block">`;
await p.setViewport({ width: 980, height: 900 });
await p.setContent(`<html><body style="margin:0;background:#6d6f76;font-family:system-ui;color:#0e0e12">
<div style="display:grid;grid-template-columns:110px 256px 96px 1fr;gap:14px 24px;padding:24px;align-items:center">
  <div style="font:600 15px system-ui">A flat</div><div>${img('icon-a-256.png',256)}</div><div>${img('icon-a-48.png',48)}</div>
  <div style="font:400 13px/1.4 system-ui">Flat mark, solid dark square, one colour. Safest: no gradient to turn to mush small.</div>
  <div style="font:600 15px system-ui">B accent</div><div>${img('icon-b-256.png',256)}</div><div>${img('icon-b-48.png',48)}</div>
  <div style="font:400 13px/1.4 system-ui">Accent mark on near-black with a hairline edge, so it does not vanish into a dark taskbar.</div>
  <div style="font:600 15px system-ui">C monogram</div><div>${img('icon-c-256.png',256)}</div><div>${img('icon-c-48.png',48)}</div>
  <div style="font:400 13px/1.4 system-ui">Bold geometric monogram: chunky bars, squared ends, one carved notch. Drawn at 48px first.</div>
</div></body></html>`);
await p.screenshot({ path: '/downloads/icon-directions.png' });
await b.close();
