import puppeteer from "puppeteer-core";
const port = process.argv[2];
const B = "http://localhost:" + port;
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const p = await b.newPage(); await p.setViewport({ width: 1280, height: 900 });
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log("FAIL", m); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const text = () => p.evaluate(() => document.body.innerText);
const click = async (t, nth = 0) => { const r = await p.evaluate((t, nth) => {
  const els = [...document.querySelectorAll("body *")].filter((e) => e.children.length === 0 && (e.textContent || "").trim() === t && e.offsetParent !== null);
  const e = els[nth]; if (!e) return false; e.click(); return true; }, t, nth); await wait(700); return r; };
await p.goto(B + "/", { waitUntil: "load" }); await wait(800);
for (const [lbl, expect] of [["Classes", "Classes"], ["Membership", "Membership options"], ["Gyms", "Gyms"], ["About", ""]]) {
  ok(await click(lbl), "nav " + lbl); const t = await text(); ok(!expect || t.includes(expect), "page " + lbl);
}
await click("Membership"); ok(await click("Join now", 1), "join plan"); await click("Cart"); ok((await text()).includes("Core plan"), "cart holds the chosen plan");
ok(await click("Checkout"), "checkout"); ok(/\u2713/.test(await text()), "done page");
await p.goto(B + "/clubs", { waitUntil: "load" }); await wait(800);
ok(await click("Join", 0), "join from gym list"); ok((await text()).includes("Membership options"), "gym join opens membership");
await click("Cart"); ok((await text()).includes("Your cart"), "cart opens");
console.log(`gym click test: ${n - fails}/${n} passed`);
await b.close(); process.exit(fails ? 1 : 0);
