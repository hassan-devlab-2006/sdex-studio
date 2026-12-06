import pptr from "puppeteer-core";
const SITES = {
  restaurant: ["home","menu","about","contact"],
  portfolio: ["home","work","about","contact"],
  docs: ["home","quickstart","reference","changelog"],
};
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const out = {};
for (const [slug, pages] of Object.entries(SITES)) {
  for (const page of pages) {
    const p = await b.newPage();
    await p.setViewport({ width: 1440, height: 900 });
    await p.goto(`http://localhost:8899/gen/${slug}-${page}.html`, { waitUntil: "networkidle0", timeout: 60000 });
    await new Promise((r) => setTimeout(r, 700));
    const m = await p.evaluate(() => ({
      h1: document.querySelectorAll("h1").length,
      h1text: document.querySelector("h1")?.textContent?.slice(0, 60) ?? "",
      imgs: [...document.querySelectorAll("img")].filter((i) => i.naturalWidth > 0).length,
      broken: [...document.querySelectorAll("img")].filter((i) => i.complete && i.naturalWidth === 0).length,
      height: document.body.scrollHeight,
    }));
    await p.screenshot({ path: `/downloads/gen/m-${slug}-${page}-1440.png`, fullPage: true });
    await p.setViewport({ width: 390, height: 844 });
    await new Promise((r) => setTimeout(r, 500));
    await p.screenshot({ path: `/downloads/gen/m-${slug}-${page}-390.png`, fullPage: true });
    out[`${slug}/${page}`] = m;
    await p.close();
  }
}
console.log(JSON.stringify(out, null, 1));
await b.close();
