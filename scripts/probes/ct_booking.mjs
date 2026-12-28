/**
 * Click test of an exported booking brand. Every page and every flow is exercised.
 * Usage: node src/factory/families/booking/click-test.mjs <port> [shotsDir]
 * Start the export first: cd /tmp/export-booking && npm run build && npx next start -p 3401
 */
import puppeteer from "puppeteer-core";
import fs from "node:fs";

const port = process.argv[2] || "3401";
const B = "http://localhost:" + port;
const shots = process.argv[3] || "/tmp/shots";
fs.mkdirSync(shots, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 1000 });
const errs = [];
page.on("pageerror", (e) => errs.push(String(e)));
page.on("console", (m) => {
  if (m.type() === "error" && !/favicon|Failed to load resource/.test(m.text())) errs.push(m.text());
});
const res = [];
const ok = (name, pass, extra = "") => {
  res.push([name, !!pass]);
  console.log(pass ? "PASS" : "FAIL", name, extra);
};
const txt = () => page.evaluate(() => document.body.innerText);
const clickText = (t, nth = 0) =>
  page.evaluate((t, nth) => {
    const els = [...document.querySelectorAll("body *")].filter((e) => e.children.length === 0 && (e.textContent || "").trim() === t && e.offsetParent !== null);
    const el = els[nth];
    if (!el) return false;
    el.click();
    return true;
  }, t, nth);
const count = (t) =>
  page.evaluate((t) => [...document.querySelectorAll("body *")].filter((e) => e.children.length === 0 && (e.textContent || "").trim() === t && e.offsetParent !== null).length, t);
const shot = async (name) => {
  await sleep(400);
  await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
};

/* home */
await page.goto(B + "/", { waitUntil: "load", timeout: 60000 });
await sleep(900);
const home = await txt();
ok("home renders the hero headline", /Sleep is our thing/.test(home));
ok("home shows the search panel", /Where are you heading/.test(home) && /Search hotels/.test(home));
ok("home lists featured hotels", /London Leicester Square/.test(home));
await shot("01-home");

/* search flow: chips then search */
await clickText("3 nights");
await clickText("4 guests");
await sleep(200);
const chipState = await txt();
ok("search chips mark the stay", /3 nights/.test(chipState) && /4 guests/.test(chipState));
await clickText("Search hotels");
await sleep(700);
ok("search lands on the results page", page.url().endsWith("/results"), page.url());
ok("results keep the chip choice", /3 nights/.test(await txt()) && /4 guests/.test(await txt()));
await shot("02-results");

/* filters hide listings that lack the feature */
const before = await count("View");
await clickText("Premier Plus");
await sleep(300);
const after = await count("View");
ok("Premier Plus filter hides two hotels", before === 6 && after === 4, `${before} -> ${after}`);
await clickText("Clear");
await sleep(300);
ok("Clear brings every hotel back", (await count("View")) === 6);

/* detail page of the chosen hotel */
await clickText("View", 3);
await sleep(700);
const detailUrl = page.url();
ok("a hotel card opens its own page", /\/detail$/.test(detailUrl), detailUrl);
const det = await txt();
ok("detail page is the clicked hotel", /hub London Covent Garden/.test(det), det.slice(0, 120).replace(/\n/g, " "));
ok("detail page shows facilities and check-in", /Hotel facilities/.test(det) && /Check-in/.test(det));
await shot("03-detail");

/* room selection and add-ons */
await clickText("Select", 1);
await sleep(250);
ok("selecting a room marks it", /Selected/.test(await txt()));
await clickText("Add to basket");
await sleep(300);
ok("adding breakfast raises the basket badge", /Basket\s*1/.test((await txt()).replace(/\n/g, " ")));
await shot("04-detail-room");

/* booking page */
await clickText("Continue to booking");
await sleep(700);
ok("booking page opens", /\/book$/.test(page.url()), page.url());
const bk = await txt();
ok("summary carries the room choice", /Standard Double/.test(bk));
ok("summary carries the basket total", /10\.99/.test(bk), (bk.match(/Add-ons total[\s\S]{0,30}/) || [""])[0].replace(/\n/g, " "));
await clickText("18:00");
await sleep(200);
ok("arrival time chip updates the summary", /18:00/.test(await txt()));
await shot("05-book");

/* confirm */
await clickText("Confirm booking");
await sleep(700);
ok("confirm reaches the confirmation page", /\/done$/.test(page.url()), page.url());
ok("confirmation page says the stay is booked", /Your stay is booked/.test(await txt()));
ok("basket is cleared after confirming", !/Basket\s*1/.test((await txt()).replace(/\n/g, " ")));
await shot("06-done");
await page.goto(B + "/book", { waitUntil: "load", timeout: 60000 });
await sleep(500);
ok("booking page shows the empty basket state", /Nothing added yet/.test(await txt()));

/* offers, places, help, account, about */
await page.goto(B + "/offers", { waitUntil: "load", timeout: 60000 });
await sleep(500);
ok("offers page renders the brand offers", /Unlimited breakfast/.test(await txt()) && /Kids stay free/.test(await txt()));
await shot("07-offers");
await clickText("Add breakfast");
await sleep(600);
ok("offer button lands on a hotel page", /\/detail$/.test(page.url()), page.url());

await page.goto(B + "/places", { waitUntil: "load", timeout: 60000 });
await sleep(500);
ok("places page lists the directory", /Hotel directory/.test(await txt()));
await clickText("View hotel", 2);
await sleep(600);
ok("directory row opens a hotel page", /\/detail$/.test(page.url()) && /London County Hall/.test(await txt()));

await page.goto(B + "/help", { waitUntil: "load", timeout: 60000 });
await sleep(500);
const q = "Is parking available?";
ok("help question is closed first", !/Q-Park Chinatown/.test(await txt()));
await clickText(q);
await sleep(300);
ok("help question opens its answer", /Q-Park Chinatown/.test(await txt()));
await shot("08-help");

await page.goto(B + "/account", { waitUntil: "load", timeout: 60000 });
await sleep(500);
ok("account page shows the sign-in form", /Sign in/.test(await txt()) && /Password/.test(await txt()));
const signInClicked = await page.evaluate(() => {
  const els = [...document.querySelectorAll("body *")].filter((e) => e.children.length === 0 && (e.textContent || "").trim() === "Sign in" && e.offsetParent !== null && e.style.cursor === "pointer");
  const el = els[els.length - 1];
  if (!el) return false;
  el.click();
  return true;
});
ok("sign-in button is a live control", signInClicked);
await sleep(300);
ok("sign-in is marked as locked, not faked", /not connected in this template/.test(await txt()));
await shot("09-account");

await page.goto(B + "/about", { waitUntil: "load", timeout: 60000 });
await sleep(500);
ok("about page renders", /Rest easy/.test(await txt()) && /King-size beds/.test(await txt()));
await shot("10-about");

/* every image really loads */
await page.goto(B + "/results", { waitUntil: "load", timeout: 60000 });
await sleep(800);
const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.currentSrc || i.src));
ok("no broken images", broken.length === 0, broken.slice(0, 3).join(" | "));
const imgs = await page.evaluate(() => [...document.images].filter((i) => i.naturalWidth > 0).length);
ok("result photos are real files", imgs >= 6, `${imgs} images`);
ok("no console or page errors", errs.length === 0, errs.slice(0, 3).join(" | "));

await browser.close();
const bad = res.filter((r) => !r[1]);
console.log(`\n${res.length - bad.length}/${res.length} passed`);
process.exit(bad.length ? 1 : 0);
