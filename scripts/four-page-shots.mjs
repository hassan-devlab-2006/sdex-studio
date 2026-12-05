/**
 * Render each page of a finished run to a PNG, one file per page, full height.
 *
 *   node scripts/four-page-shots.mjs /tmp/four-page-after /downloads four-page
 */
import fs from "node:fs";
import path from "node:path";
import puppeteer from "puppeteer-core";

const [dir = "/tmp/four-page-after", outDir = "/downloads", prefix = "four-page"] = process.argv.slice(2);
const pages = ["Home", "Features", "Pricing", "Contact"];
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--hide-scrollbars"],
});
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  for (const name of pages) {
    const file = path.join(dir, `${name}.html`);
    if (!fs.existsSync(file)) throw new Error(`missing ${file}`);
    await page.goto(`file://${file}`, { waitUntil: "networkidle0" });
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    const out = path.join(outDir, `${prefix}-${name}.png`);
    await page.screenshot({ path: out, fullPage: true });
    console.log(`${name}\t${height}px\t${out}\t${fs.statSync(out).size} bytes`);
  }
} finally {
  await browser.close();
}
