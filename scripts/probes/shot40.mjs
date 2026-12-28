import fs from 'node:fs';
import pptr from 'puppeteer-core';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const urls = [
  ['part-pull', fs.readFileSync('/tmp/pv3.txt','utf8').trim()],
  ['composed', fs.readFileSync('/tmp/pv4.txt','utf8').trim()],
];
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const [name, url] of urls) {
  const p = await b.newPage();
  await p.setViewport({ width: 1440, height: 900 });
  const resp = await p.goto(url, { waitUntil: 'networkidle2' });
  await sleep(1200);
  const title = await p.title();
  const h = await p.evaluate(() => document.body.scrollHeight);
  await p.screenshot({ path: `/downloads/agent-${name}.png`, fullPage: true });
  console.log(name, resp.status(), JSON.stringify(title), h);
  await p.close();
}
await b.close();
