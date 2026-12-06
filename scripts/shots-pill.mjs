import pptr from "puppeteer-core";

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
    await p.setViewport({ width: 1440, height: 900 });
    await p.goto(`${site.url}&screen=${page}`, { waitUntil: "networkidle0", timeout: 60000 });
    await new Promise((r) => setTimeout(r, 900));
    const m = await p.evaluate(() => {
      // The switcher is the fixed pill; read its chips and which one is on.
      const bar = [...document.querySelectorAll("div")].find((d) => getComputedStyle(d).position === "fixed" && d.querySelector("a[href*='screen=']"));
      const chips = bar ? [...bar.querySelectorAll("a")].map((a) => ({ label: a.textContent.trim(), on: a.getAttribute("style").includes("background:#f2f2f4") })) : [];
      return {
        chips,
        active: chips.filter((c) => c.on).map((c) => c.label),
        bars: document.querySelectorAll("a[href*='screen=']").length,
        h1: document.querySelectorAll("h1").length,
      };
    });
    if (page === "home" || page === "menu" || page === "work" || page === "quickstart") {
      await p.screenshot({ path: `/downloads/gen/pill-${site.slug}-${page}-1440.png` });
    }
    out[`${site.slug}/${page}`] = m;
    await p.close();
  }
}
console.log(JSON.stringify(out, null, 1));
await b.close();
