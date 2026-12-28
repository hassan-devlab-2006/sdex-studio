import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 1000 });
const msgs = [];
p.on('console', (m) => msgs.push(m.type() + ': ' + m.text()));
p.on('pageerror', (e) => msgs.push('pageerror: ' + e.message));
const pages = [['/', 'landing'], ['/pricing', 'pricing'], ['/docs', 'docs'], ['/changelog', 'changelog'], ['/login', 'login'], ['/signup', 'signup'], ['/notfound', '404']];
for (const [u, name] of pages) {
  await p.goto('https://tessera-sample.vercel.app' + u, { waitUntil: 'networkidle2', timeout: 60000 });
  await new Promise(r => setTimeout(r, 700));
  await p.screenshot({ path: `/downloads/tessera-${name}.png`, fullPage: true });
}
console.log('console:', msgs.filter(m => /error|Refused|violat/i.test(m)).slice(0, 5).join(' | ') || 'clean');
await b.close();
