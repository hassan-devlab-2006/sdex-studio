/**
 * The window buttons belong to the packaged app only. This captures the title bar twice: once as a
 * browser sees it (no bridge, no buttons) and once with the desktop bridge present (buttons shown).
 *
 * Usage: node windowcontrols.mjs [url]
 */
import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const url = process.argv[2] || process.env.FORGE_URL || 'http://localhost:3100';
const clip = { x: 1300, y: 0, width: 620, height: 90 };
const b = await pptr.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });

const web = await b.newPage();
await web.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
await openEditor(web, url);
await sl(2500);
const webState = await web.evaluate(() => ({ buttons: document.querySelectorAll('[data-testid^="win-"]').length }));
await web.screenshot({ path: '/downloads/windowcontrols-web.png', clip });
console.log('WEB', JSON.stringify(webState));

const desk = await b.newPage();
await desk.evaluateOnNewDocument(() => { window.forgeDesktop = { window: () => {} }; });
await desk.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
await openEditor(desk, url);
await sl(2500);
const deskState = await desk.evaluate(() => ({ buttons: document.querySelectorAll('[data-testid^="win-"]').length }));
await desk.screenshot({ path: '/downloads/windowcontrols-desktop.png', clip });
console.log('DESKTOP', JSON.stringify(deskState));
await b.close();
