import pptr from "puppeteer-core";
import fs from "node:fs";
const txt = fs.readFileSync("scripts/nav-measure.mjs", "utf8");
const urls = Object.fromEntries([...txt.matchAll(/(restaurant|portfolio|docs): "(https:[^"]+)"/g)].map((m) => [m[1], m[2]]));
const PAGES = { restaurant: ["home","menu","about","contact"], portfolio: ["home","work","about","contact"], docs: ["home","quickstart","reference","changelog"] };
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
for (const [slug, pages] of Object.entries(PAGES)) for (const pg of pages) {
  const p = await b.newPage();
  await p.setViewport({ width: 1440, height: 900 });
  await p.goto(`${urls[slug]}&screen=${pg}`, { waitUntil: "networkidle0", timeout: 60000 });
  await new Promise((r) => setTimeout(r, 900));
  await p.screenshot({ path: `/downloads/gen/final-${slug}-${pg}-1440.png`, fullPage: true });
  await p.close();
}
await b.close();
