import { readdirSync } from "node:fs";
import pptr from "puppeteer-core";

const folders = [
  "ask_italian", "abou_el_sid", "coco_di_mama", "zaatar_w_zeit", "pho_cafe", "itsu",
  "pentagram", "ogilvy", "criterion", "flock",
  "boohoo", "cultbeauty", "zalando",
  "hostelworld", "eurostar", "avis",
  "puregym", "orangetheory", "crunch",
  "coolblue", "bestbuy",
];

const items = [];
for (const folder of folders) {
  const files = readdirSync("public/brandimg/" + folder).filter((f) => /\.(webp|png|jpe?g)$/i.test(f)).slice(0, 4);
  for (const file of files) items.push({ src: "/brandimg/" + folder + "/" + file, label: folder + "/" + file });
}

const cells = items
  .map((i) => `<figure style="margin:0;width:220px"><img src="${i.src}" style="width:220px;height:150px;object-fit:cover;display:block;background:#eee"><figcaption style="font:11px/1.3 monospace;padding:4px 0;word-break:break-all">${i.label}</figcaption></figure>`)
  .join("");
const html = `<!doctype html><html><body style="margin:0;padding:12px;display:flex;flex-wrap:wrap;gap:10px;background:#fff">${cells}</body></html>`;

import { writeFileSync, mkdirSync } from "node:fs";
mkdirSync("public/sheet", { recursive: true });
writeFileSync("public/sheet/index.html", html);

const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 1200 });
await p.goto("http://127.0.0.1:8899/sheet/index.html", { waitUntil: "networkidle0" });
await new Promise((r) => setTimeout(r, 800));
await p.screenshot({ path: "/downloads/gen/sheet.png", fullPage: true });
console.log("cells", items.length);
await b.close();
