/**
 * Click test of an exported booking brand. Every page and every flow is exercised.
 * Usage: node src/factory/families/booking/click-test.mjs <port> [shotsDir] [brandJson]
 * Start the export first: cd /tmp/export-booking && npm run build && npx next start -p 3401
 * Expectations come from the brand JSON, so the same test covers every brand.
 */
import puppeteer from "puppeteer-core";
import fs from "node:fs";

const port = process.argv[2] || "3401";
const shots = process.argv[3] || "/tmp/shots";
const brandPath = process.argv[4] || new URL("./brands/premier_inn.json", import.meta.url).pathname;
const brand = JSON.parse(fs.readFileSync(brandPath, "utf8"));
const B = "http://localhost:" + port;
fs.mkdirSync(shots, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rx = (s) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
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

const listings = brand.listings.items;
const units = brand.units.items;
const extras = brand.extras.items;
const nights = brand.search.nights;
const guests = brand.search.guests;
const nightChip = nights[Math.min(2, nights.length - 1)];
const guestChip = guests[Math.min(1, guests.length - 1)];
const arrival = brand.book.arrivals[Math.min(2, brand.book.arrivals.length - 1)];
const pricedExtra = extras.find((e) => /\d/.test(e.price || ""));
const filter = brand.filters.find((f) => {
  const lack = listings.filter((l) => (l.lacks || []).includes(f.flag)).length;
  return lack > 0 && lack < listings.length;
});
const filterHidden = filter ? listings.filter((l) => (l.lacks || []).includes(filter.flag)).length : 0;
const cardIdx = Math.min(3, listings.length - 1);
const roomIdx = Math.min(1, units.length - 1);
const faq = brand.help.items[0];

/* home */
await page.goto(B + "/", { waitUntil: "load", timeout: 60000 });
await sleep(900);
const home = await txt();
ok("home renders the hero headline", rx(brand.hero.headline).test(home));
ok("home shows the search panel", rx(brand.search.title).test(home) && rx(brand.search.cta).test(home));
ok("home lists featured stays", rx(listings[0].name).test(home));
await shot("01-home");

/* search flow: chips then search */
await clickText(nightChip);
await clickText(guestChip);
await sleep(200);
const chipState = await txt();
ok("search chips mark the stay", rx(nightChip).test(chipState) && rx(guestChip).test(chipState));
await clickText(brand.search.cta);
await sleep(700);
ok("search lands on the results page", page.url().endsWith("/results"), page.url());
ok("results keep the chip choice", rx(nightChip).test(await txt()) && rx(guestChip).test(await txt()));
await shot("02-results");

/* filters hide listings that lack the feature */
const before = await count("View");
if (filter) {
  await clickText(filter.label);
  await sleep(300);
  const after = await count("View");
  ok(`${filter.label} filter hides ${filterHidden}`, before === listings.length && after === listings.length - filterHidden, `${before} -> ${after}`);
  await clickText("Clear");
  await sleep(300);
  ok("Clear brings every stay back", (await count("View")) === listings.length);
} else {
  ok("a discriminating filter exists", false, "no filter hides a known subset");
}

/* detail page of the chosen stay */
await clickText("View", cardIdx);
await sleep(700);
const detailUrl = page.url();
ok("a card opens its own page", /\/detail$/.test(detailUrl), detailUrl);
const det = await txt();
ok("detail page is the clicked stay", rx(listings[cardIdx].name).test(det), det.slice(0, 120).replace(/\n/g, " "));
ok("detail page shows facilities and check-in", !listings[cardIdx].checkIn || /Check-in/.test(det));
await shot("03-detail");

/* room selection and add-ons */
const continueCta = brand.labels?.continueCta ?? "Continue to booking";
const placeCta = brand.labels?.placeCta ?? "View hotel";
await clickText("Select", roomIdx);
await sleep(250);
ok("selecting a room marks it", /Selected/.test(await txt()));
if (pricedExtra) {
  await clickText("Add to basket");
  await sleep(300);
  ok("adding an extra raises the basket badge", /Basket\s*1/.test((await txt()).replace(/\n/g, " ")));
}
await shot("04-detail-room");

/* booking page */
await clickText(continueCta);
await sleep(700);
ok("booking page opens", /\/book$/.test(page.url()), page.url());
const bk = await txt();
ok("summary carries the room choice", rx(units[roomIdx].name).test(bk));
if (pricedExtra) ok("summary carries the basket total", rx(pricedExtra.price).test(bk), (bk.match(/Add-ons total[\s\S]{0,30}/) || [""])[0].replace(/\n/g, " "));
await clickText(arrival);
await sleep(200);
ok("arrival time chip updates the summary", rx(arrival).test(await txt()));
await shot("05-book");

/* confirm */
await clickText("Confirm booking");
await sleep(700);
ok("confirm reaches the confirmation page", /\/done$/.test(page.url()), page.url());
ok("confirmation page says the stay is booked", rx(brand.done.title).test(await txt()));
ok("basket is cleared after confirming", !/Basket\s*1/.test((await txt()).replace(/\n/g, " ")));
await shot("06-done");
await page.goto(B + "/book", { waitUntil: "load", timeout: 60000 });
await sleep(500);
ok("booking page shows the empty basket state", /Nothing added yet/.test(await txt()));

/* offers, places, help, account, about */
await page.goto(B + "/offers", { waitUntil: "load", timeout: 60000 });
await sleep(500);
ok("offers page renders the brand offers", rx(brand.offers.items[0].title).test(await txt()) && rx(brand.offers.items[Math.min(1, brand.offers.items.length - 1)].title).test(await txt()));
await shot("07-offers");
await clickText(brand.offers.items[0].cta);
await sleep(600);
ok("offer button lands on its route", page.url().includes("/" + brand.offers.items[0].go), page.url());

await page.goto(B + "/places", { waitUntil: "load", timeout: 60000 });
await sleep(500);
ok("places page lists the directory", rx(brand.places.title).test(await txt()));
const placeIdx = Math.min(2, listings.length - 1);
await clickText(placeCta, placeIdx);
await sleep(600);
ok("directory row opens a stay page", /\/detail$/.test(page.url()) && rx(listings[placeIdx].name).test(await txt()));

await page.goto(B + "/help", { waitUntil: "load", timeout: 60000 });
await sleep(500);
const answerBit = faq.a.slice(0, 24);
ok("help question is closed first", !rx(answerBit).test(await txt()));
await clickText(faq.q);
await sleep(300);
ok("help question opens its answer", rx(answerBit).test(await txt()));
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
ok("sign-in is marked as locked, not faked", /not connected yet/.test(await txt()));
await shot("09-account");

await page.goto(B + "/about", { waitUntil: "load", timeout: 60000 });
await sleep(500);
ok("about page renders", rx(brand.about.title).test(await txt()) && rx(brand.about.points[0]).test(await txt()));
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
