// Click test for a saas brand. Usage: node saas-test.mjs <port> <brand-id>
import puppeteer from "puppeteer-core";
import fs from "fs";
const [port, bid] = process.argv.slice(2);
const B = "http://localhost:" + port;
const brand = JSON.parse(fs.readFileSync("src/brands-learn/" + bid + ".json", "utf8"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const p = await b.newPage(); await p.setViewport({ width: 1280, height: 900 });
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
p.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource/.test(m.text())) errs.push(m.text()); });
let fails = 0, total = 0;
const ok = (n, v, x = "") => { total++; if (!v) fails++; console.log(v ? "PASS" : "FAIL", n, x); };
const txt = () => p.evaluate(() => document.body.innerText);
const click = (t, nth = 0) => p.evaluate((t, nth) => { const e = [...document.querySelectorAll("body *")].filter((e) => e.children.length === 0 && e.textContent.trim() === t && e.offsetParent)[nth]; if (!e) return false; e.click(); return true; }, t, nth);
const overflow = () => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const go = async (r) => { await p.goto(B + r, { waitUntil: "load", timeout: 60000 }); await sleep(500); };

await go("/");
let t = await txt();
ok("home shows headline", t.includes(brand.hero.headline.slice(0, 20)));
ok("home has no horizontal overflow", (await overflow()) <= 0, String(await overflow()));
const fq = brand.faq[0];
ok("faq opens", (await click(fq.q)) && (await sleep(300), (await txt()).includes(fq.a.slice(0, 30))));
await go("/product"); t = await txt();
ok("product lists every item", brand.items.every((i) => t.includes(i.name)));
ok("product has no overflow", (await overflow()) <= 0);
const query = await p.$('input[placeholder]');
if (query) { await query.type(brand.items[0].name.slice(0, 5), { delay: 10 }); await sleep(400); ok("product search filters", (await txt()).includes(brand.items[0].name)); }
await go("/pricing"); t = await txt();
ok("pricing lists every plan", brand.plans.every((pl) => t.includes(pl.name) && t.includes(pl.price)));
ok("pricing has no overflow", (await overflow()) <= 0, String(await overflow()));
const wide = await p.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 1 && e.offsetParent).length);
ok("nothing past the right edge", wide === 0, String(wide));
const pl = brand.plans.find((x) => x.hot) || brand.plans[0];
const idx = brand.plans.indexOf(pl);
ok("plan cta click", await click(pl.cta, brand.plans.filter((x, k) => k < idx && x.cta === pl.cta).length));
await sleep(600); t = await txt();
ok("signup shows selected plan", t.includes("Selected plan: " + pl.name), p.url());
ok("create account", await click("Create account")); await sleep(700);
ok("signup reaches done", /account is ready|all set/i.test(await txt()));
for (const r of ["/about", "/signup", "/done"]) { await go(r); ok("route " + r, (await txt()).length > 150); }
ok("no console or page errors", errs.length === 0, errs.slice(0, 2).join("|"));
await b.close();
console.log(`${total - fails}/${total} passed`);
process.exit(fails ? 1 : 0);
