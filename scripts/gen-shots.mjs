import pptr from "puppeteer-core";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const out = {};
for (const slug of ["restaurant", "portfolio", "docs"]) {
  const p = await b.newPage();
  await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await p.goto("http://127.0.0.1:8899/gen/" + slug + ".html", { waitUntil: "networkidle0" });
  await new Promise((r) => setTimeout(r, 800));
  const m = await p.evaluate(() => ({
    h1: document.querySelectorAll("h1").length,
    imgs: [...document.querySelectorAll("img")].filter((i) => i.naturalWidth > 0).length,
    height: document.body.scrollHeight,
    firstText: (document.body.innerText || "").slice(0, 160).replace(/\n+/g, " / "),
  }));
  await p.screenshot({ path: "/downloads/gen/" + slug + "-1440.png", fullPage: true });
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await new Promise((r) => setTimeout(r, 500));
  await p.screenshot({ path: "/downloads/gen/" + slug + "-390.png", fullPage: true });
  out[slug] = m;
  await p.close();
}
console.log(JSON.stringify(out, null, 1));
await b.close();
