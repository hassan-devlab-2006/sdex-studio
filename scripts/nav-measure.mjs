import pptr from "puppeteer-core";
const MODE = process.argv[2] ?? "local";
const LIVE = { restaurant: "https://sdex-studio.vercel.app/s/p_RbQjXanEl7gH?t=sdx_sh_9fDqTIxK7bwUshLIEZXtfL8ltjprp4fz", portfolio: "https://sdex-studio.vercel.app/s/p_ky1fmgS487eY?t=sdx_sh_XfuRobbuxM9KwPDhjhimO4KxbHhxDeYV", docs: "https://sdex-studio.vercel.app/s/p_P6HCF56uQf6S?t=sdx_sh_XELt0HGwulBKjs1d0WMEDtkqc8ljCVwa" };
const base = (s, pg) => MODE === "live" ? `${LIVE[s]}&screen=${pg}` : `http://localhost:8899/gen/${s}-${pg}.html`;
const SITES = { restaurant: "home", portfolio: "home", docs: "home" };
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
for (const [slug, page] of Object.entries(SITES)) for (const w of [1440, 390]) {
  const p = await b.newPage();
  await p.setViewport({ width: w, height: 900 });
  await p.goto(base(slug, page), { waitUntil: "networkidle0", timeout: 60000 });
  await new Promise((r) => setTimeout(r, 600));
  const m = await p.evaluate(() => {
    const nav = document.querySelector("[data-forge-nav]");
    // the CTA is the last visible element child holding text
    const cands = [...nav.querySelectorAll("p")].filter((e) => e.getBoundingClientRect().width > 0);
    const last = cands[cands.length - 1];
    const btn = last.closest("div");
    const rg = document.createRange(); rg.selectNodeContents(last);
    const rects = [...rg.getClientRects()].map((r) => Math.round(r.top));
    return { label: last.textContent.trim(), btnH: Math.round(btn.getBoundingClientRect().height), lines: new Set(rects).size };
  });
  console.log(slug, w, JSON.stringify(m));
  if (w === 1440 && slug !== "portfolio") await p.screenshot({ path: `/downloads/gen/navfix-${slug}-1440.png`, clip: { x: 0, y: 0, width: 1440, height: 420 } });
  await p.close();
}
await b.close();
