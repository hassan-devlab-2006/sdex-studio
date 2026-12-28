// Click test of one exported fintech brand. Starts nothing: run the export first, then
//   npx next start -p 3304 &   (in the export folder)
//   node src/factory/families/fintech/click-test.mjs 3304 [screenshotDir]
import fs from "node:fs";
import puppeteer from "puppeteer-core";

const port = process.argv[2] || "3304";
const shots = process.argv[3] || "/tmp/fintech-shots";
const B = "http://localhost:" + port;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(shots, { recursive: true });

const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });

const results = [];
const ok = (name, pass, extra = "") => { results.push([name, !!pass]); console.log(pass ? "PASS" : "FAIL", name, extra); };
const txt = () => page.evaluate(() => document.body.innerText);
const visible = (needle) => page.evaluate((n) => document.body.innerText.includes(n), needle);
const clickText = async (t, nth = 0) => page.evaluate((t, nth) => {
  const els = [...document.querySelectorAll("body *")].filter((e) => e.children.length === 0 && (e.textContent || "").trim() === t && e.offsetParent !== null);
  const el = els[nth]; if (!el) return false; el.click(); return true;
}, t, nth);
const goLink = async (href) => page.evaluate((href) => {
  const a = [...document.querySelectorAll("a")].find((x) => x.getAttribute("href") === href);
  if (!a) return false; a.click(); return true;
}, href);

// home
await page.goto(B + "/", { waitUntil: "load", timeout: 60000 });
await sleep(500);
ok("home: hero headline", await visible("The international account that saves you money"));
ok("home: product cards", await visible("Wise Account"));
ok("home: stats band", await visible("18.9 million"));
await page.screenshot({ path: shots + "/01-home.png", fullPage: true });

// nav link to pricing
ok("home: nav opens /pricing", await goLink("/pricing"));
await sleep(700);
ok("pricing: fee rows with real values", (await visible("2.69% of the amount over 250 GBP")) && (await visible("6.11 USD")), page.url());
await page.screenshot({ path: shots + "/02-pricing.png", fullPage: true });

// help: accordion + search
await page.goto(B + "/help", { waitUntil: "load", timeout: 60000 });
await sleep(400);
ok("help: answers start hidden", !(await visible("Opening a Wise account is free")));
ok("help: question opens the answer", (await clickText("How much does it cost to open an account?")) && (await (async () => { await sleep(300); return visible("Opening a Wise account is free"); })()));
await page.type('input[placeholder="Search help"]', "card");
await sleep(400);
const helpText = await txt();
ok("help: search narrows the list", helpText.includes("How much does the card cost?") && !helpText.includes("How many currencies can I hold?"));

// sign in -> demo app
await page.goto(B + "/signin", { waitUntil: "load", timeout: 60000 });
await sleep(400);
ok("signin: locked marker is shown", await visible("Enable here: sign-in is not connected"));
await page.screenshot({ path: shots + "/03-signin.png", fullPage: true });
ok("signin: demo account opens the app", await clickText("Open the demo account"));
await sleep(800);
ok("app: balance is visible", (await visible("2,480.15")) && (await visible("Recent activity")), page.url());
await page.screenshot({ path: shots + "/04-app.png", fullPage: true });

// transfer flow
ok("app: send money opens transfer", await clickText("Send money"));
await sleep(800);
ok("transfer: amount hidden before a recipient", !(await visible("Add a note")));
ok("transfer: pick a recipient", await clickText("Marta K."));
await sleep(300);
ok("transfer: amount step appears", await page.evaluate(() => { const i = document.querySelector('input[placeholder="Add a note"]'); return !!i && i.offsetParent !== null; }));
ok("transfer: choose an amount", await clickText("250"));
await sleep(300);
ok("transfer: review shows recipient and amount", (await visible("Review the transfer")) && (await visible("250 GBP")), "");
await page.screenshot({ path: shots + "/05-transfer.png", fullPage: true });
ok("transfer: confirm reaches done", await clickText("Confirm and send"));
await sleep(800);
ok("done: demo notice", (await visible("No money moved")) && (await visible("All set")), page.url());

// bills + cart
await page.goto(B + "/bills", { waitUntil: "load", timeout: 60000 });
await sleep(400);
ok("bills: empty queue state", await visible("Nothing queued yet"));
await clickText("Add", 0); await sleep(250);
await clickText("Add", 1); await sleep(400);
const billsText = await txt();
const lines = await page.evaluate(() => document.querySelectorAll('[aria-label="Less"]').length);
ok("bills: two bills in the queue", lines === 2, "lines=" + lines + " total=" + (billsText.match(/Total\s*\n?\s*([^\n]+)/)?.[1] || ""));
ok("bills: total is the sum", /£82\.20/.test(billsText), billsText.match(/£\d+\.\d\d/)?.[0] || "no total");
await page.screenshot({ path: shots + "/06-bills.png", fullPage: true });
ok("bills: pay clears the queue", (await clickText("Pay all bills")) && (await (async () => { await sleep(800); return visible("No money moved"); })()));
await page.goto(B + "/bills", { waitUntil: "load", timeout: 60000 });
await sleep(400);
ok("bills: queue is empty after paying", await visible("Nothing queued yet"));

// card freeze
await page.goto(B + "/card", { waitUntil: "load", timeout: 60000 });
await sleep(400);
ok("card: starts active", await visible("Card is active"));
ok("card: freeze works", (await clickText("Freeze card")) && (await (async () => { await sleep(300); return visible("Card is frozen"); })()));
ok("card: unfreeze works", (await clickText("Unfreeze card")) && (await (async () => { await sleep(300); return visible("Card is active"); })()));
ok("card: spending limit chips", (await clickText("1,000 GBP")) && (await (async () => { await sleep(300); return visible("Limit set to"); })()));
await page.screenshot({ path: shots + "/07-card.png", fullPage: true });

// activity filter
await page.goto(B + "/activity", { waitUntil: "load", timeout: 60000 });
await sleep(400);
const allRows = await page.evaluate(() => document.body.innerText.split("\n").filter((l) => /GBP$/.test(l.trim())).length);
ok("activity: all rows shown", allRows >= 8, String(allRows));
await clickText("Travel"); await sleep(350);
const travelRows = await page.evaluate(() => document.body.innerText.split("\n").filter((l) => /GBP$/.test(l.trim())).length);
ok("activity: category chip filters", travelRows === 1 && (await visible("Ryanair")), String(travelRows));
await page.screenshot({ path: shots + "/08-activity.png", fullPage: true });

// remaining routes render
for (const r of ["/products", "/cards", "/security", "/company", "/open"]) {
  await page.goto(B + r, { waitUntil: "load", timeout: 60000 });
  ok("route " + r + " renders", (await txt()).length > 200);
}
ok("no console or page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
const bad = results.filter((r) => !r[1]);
console.log(`\n${results.length - bad.length}/${results.length} passed`);
process.exit(bad.length ? 1 : 0);
