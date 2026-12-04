// Click test for one exported learn-family brand. Usage: node click-test.mjs <port> <kind> [shotsDir]
// Run from the project root so puppeteer-core resolves. Chrome at /usr/bin/google-chrome.
import puppeteer from "puppeteer-core";
import fs from "fs";

const port = process.argv[2] || "3411";
const kind = process.argv[3] || "education";
const shots = process.argv[4] || "/downloads/shots";
const B = "http://localhost:" + port;
const bid = process.argv[5] || (kind === "education" ? "udacity" : "digitalocean");
const brand = JSON.parse(fs.readFileSync("src/brands/" + (bid === "udacity" ? "education" : bid === "puregym" ? "gym" : "hosting") + "/" + bid + ".json", "utf8"));
const hasPlans = brand.plans.length > 0;
const cardCta = brand.itemLabels.cta;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(shots, { recursive: true });

const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 950 });
const errs = [];
p.on("pageerror", (e) => errs.push(String(e)));
p.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource/.test(m.text())) errs.push(m.text()); });

const res = [];
const ok = (name, v, extra = "") => { res.push([name, !!v]); console.log(v ? "PASS" : "FAIL", name, extra); };
const txt = () => p.evaluate(() => document.body.innerText);
const clickText = async (t, nth = 0) => p.evaluate((t, nth) => {
  const els = [...document.querySelectorAll("body *")].filter((e) => e.children.length === 0 && (e.textContent || "").trim() === t && e.offsetParent !== null);
  const e = els[nth]; if (!e) return false; e.click(); return true;
}, t, nth);
const countText = (t) => p.evaluate((t) => [...document.querySelectorAll("body *")].filter((e) => e.children.length === 0 && (e.textContent || "").trim() === t && e.offsetParent !== null).length, t);
const typeInto = async (ph, value) => {
  const el = await p.$(`input[placeholder="${ph}"]`);
  if (!el) return false;
  await el.click({ clickCount: 3 });
  await el.type(value, { delay: 12 });
  await sleep(350);
  return true;
};

// home
await p.goto(B + "/", { waitUntil: "load", timeout: 60000 });
await sleep(700);
const home = await txt();
ok("home renders headline", home.length > 300);
ok("nav shows the brand and links", /Courses and paths|Programs and courses|Pricing/.test(home));
await p.screenshot({ path: shots + "/" + kind + "-home.png", fullPage: false });

// faq toggle
const faqOpen = await clickText((await txt()).includes("Is there a free plan?") ? "Is there a free plan?" : (await txt()).includes("Can I cancel anytime?") ? "Can I cancel anytime?" : "What is a DigitalOcean Droplet?");
await sleep(300);
ok("faq question opens an answer", faqOpen && /always free|Linux-based virtual machine|no long-term commitment/.test(await txt()));

// hero cta leads into the site
const cta = await p.evaluate(() => { const a = [...document.querySelectorAll("a")].find((x) => x.getAttribute("href") && x.getAttribute("href") !== "/"); return a ? a.getAttribute("href") : ""; });
ok("hero cta is a real route", !!cta, cta);

if (kind === "education") {
  await p.goto(B + "/catalog", { waitUntil: "load", timeout: 60000 });
  await sleep(600);
  const all = await countText(cardCta);
  ok("catalog lists courses", all >= 3, "cards=" + all);
  await p.screenshot({ path: shots + "/" + kind + "-catalog.png" });

  const typed = await typeInto("Search " + brand.itemLabels.list.toLowerCase(), brand.items[0].name);
  await sleep(400);
  const filtered = await countText(cardCta);
  ok("search narrows the catalog", typed && filtered > 0 && filtered < all, `${all} -> ${filtered}`);
  await typeInto("Search " + brand.itemLabels.list.toLowerCase(), "");
  await sleep(300);

  const beforeTab = await txt();
  const tabbed = await clickText(brand.groups[brand.groups.length - 1]);
  await sleep(350);
  ok("group tab changes the catalog", tabbed && beforeTab !== (await txt()));

  await p.goto(B + "/detail", { waitUntil: "load", timeout: 60000 });
  await sleep(500);
  ok("detail shows a course", (await txt()).includes(brand.items[0].name));
  const marked = await clickText("Mark complete");
  await sleep(300);
  ok("mark complete flips the lesson", marked && /Completed/.test(await txt()));
  await p.screenshot({ path: shots + "/" + kind + "-detail.png" });

  if (hasPlans) {
    await p.goto(B + "/pricing", { waitUntil: "load", timeout: 60000 });
    await sleep(500);
    const annual = await txt();
    ok("annual price shows", /\$14\.99/.test(annual));
    const monthly = await clickText("Billed monthly");
    await sleep(350);
    ok("billing switch shows the monthly price", monthly && /\$29\.99/.test(await txt()));
    ok("plan comparison renders", /Skill paths/.test(await txt()));
    await p.screenshot({ path: shots + "/" + kind + "-pricing.png" });

    const tryPlus = await clickText("Try Plus for free");
    await sleep(700);
    ok("plan cta reaches signup with the plan", tryPlus && /Selected plan: Plus/.test(await txt()), p.url());
    await clickText("Create account");
    await sleep(700);
    ok("signup reaches done", /account is ready|all set/i.test(await txt()));

  } else {
    ok("no pricing page link when the site lists no plans", !/Pricing/.test(await txt()));
    await p.goto(B + "/signup", { waitUntil: "load", timeout: 60000 });
    await sleep(500);
    await clickText("Create account");
    await sleep(700);
    ok("signup reaches done", /account is ready/.test(await txt()));
  }

  await p.goto(B + "/learn", { waitUntil: "load", timeout: 60000 });
  await sleep(500);
  ok("my learning lists enrolled courses", /My learning/.test(await txt()) && (await countText("Mark complete")) > 0);
} else {
  await p.goto(B + "/pricing", { waitUntil: "load", timeout: 60000 });
  await sleep(600);
  ok("pricing lists sizes", (await countText("Add to cart")) >= 3);
  await p.screenshot({ path: shots + "/" + kind + "-pricing.png" });

  const first = await clickText("Add to cart", 0);
  await sleep(250);
  await clickText("Add to cart", 1);
  await sleep(300);
  ok("add to cart twice", first);
  ok("nav cart badge counts 2", /Cart\s*2/.test(await txt()));

  const beforeTab = await txt();
  await clickText("CPU-Optimized");
  await sleep(350);
  ok("size tab changes the list", beforeTab !== (await txt()));

  const wentCart = await clickText("Cart");
  await sleep(800);
  const cart = await txt();
  ok("cart lists lines and a total", /Total/.test(cart) && /\$\d/.test(cart));
  const t0 = (cart.match(/Total\s*\n+\s*([^\n]+)/) || [])[1];
  await p.evaluate(() => { const b = document.querySelector('[aria-label="More"]'); b && b.click(); });
  await sleep(300);
  const t1 = ((await txt()).match(/Total\s*\n+\s*([^\n]+)/) || [])[1];
  ok("plus button raises the total", t0 && t1 && t0 !== t1, `${t0} -> ${t1}`);
  await p.screenshot({ path: shots + "/" + kind + "-cart.png" });

  ok("nav cart link opens the cart", wentCart && /Your cart/.test(cart), p.url());
  await clickText("Checkout");
  await sleep(800);
  ok("checkout reaches done", /Order placed/.test(await txt()), p.url());
  await clickText("Cart");
  await sleep(700);
  ok("cart is cleared after checkout", /Nothing here yet/.test(await txt()));

  await p.goto(B + "/regions", { waitUntil: "load", timeout: 60000 });
  await sleep(500);
  ok("regions table renders", /NYC1/.test(await txt()));
  await p.goto(B + "/docs", { waitUntil: "load", timeout: 60000 });
  await sleep(500);
  ok("docs render", /Deploy your first Droplet/.test(await txt()));
}

for (const r of ["/about", "/signup", "/done"]) {
  await p.goto(B + r, { waitUntil: "load", timeout: 60000 });
  await sleep(300);
  ok("route " + r + " renders", (await txt()).length > 200);
}

ok("no console or page errors", errs.length === 0, errs.slice(0, 3).join(" | "));
await p.goto(B + "/", { waitUntil: "load", timeout: 60000 });
await sleep(600);
await p.screenshot({ path: shots + "/" + kind + "-home.png" });
await b.close();
const bad = res.filter((r) => !r[1]);
console.log(`\n${res.length - bad.length}/${res.length} passed`);
process.exit(bad.length ? 1 : 0);
