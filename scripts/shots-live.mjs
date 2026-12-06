import pptr from "puppeteer-core";

const W = process.argv[2] ?? "1440";
const SITES = [
  { slug: "restaurant", url: "https://sdex-studio.vercel.app/s/p_K8PTb6sQ3TWP?t=sdx_sh_fhUtrkbGGhcZOUeCS4N1d6CFTUg4awnI", pages: ["home", "menu", "about", "contact"] },
  { slug: "portfolio", url: "https://sdex-studio.vercel.app/s/p_er5xkdWyqXO4?t=sdx_sh_qEI4oDO3bI2gJSOYOv7oJgXawjBWCPGc", pages: ["home", "work", "about", "contact"] },
  { slug: "docs", url: "https://sdex-studio.vercel.app/s/p_vscE4OjzFqj0?t=sdx_sh_7gYHG2RdxBZnNqVWG7NbKFO01hcyihQ9", pages: ["home", "quickstart", "reference", "changelog"] },
];

const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const out = {};
for (const site of SITES) {
  for (const page of site.pages) {
    const p = await b.newPage();
    await p.setViewport(W === "390" ? { width: 390, height: 844 } : { width: 1440, height: 900 });
    await p.goto(`${site.url}&screen=${page}`, { waitUntil: "networkidle0", timeout: 60000 });
    await new Promise((r) => setTimeout(r, 800));
    const m = await p.evaluate(() => {
      const anchors = [...document.querySelectorAll("a")].map((a) => a.getAttribute("href") ?? "");
      const screens = [...new Set(anchors.map((h) => (h.match(/[?&]screen=([^&]+)/) ?? [])[1]).filter(Boolean))];
      const dead = anchors.filter((h) => !h || h === "#").length;
      return {
        h1: document.querySelectorAll("h1").length,
        h1text: document.querySelector("h1")?.textContent?.slice(0, 50) ?? "",
        imgs: [...document.querySelectorAll("img")].filter((i) => i.naturalWidth > 0).length,
        broken: [...document.querySelectorAll("img")].filter((i) => i.complete && i.naturalWidth === 0).length,
        anchors: anchors.length,
        deadAnchors: dead,
        screens,
        height: document.body.scrollHeight,
      };
    });
    await p.screenshot({ path: `/downloads/gen/live-${site.slug}-${page}-${W}.png`, fullPage: true });
    out[`${site.slug}/${page}`] = m;
    await p.close();
  }
}
console.log(JSON.stringify(out, null, 1));
await b.close();
