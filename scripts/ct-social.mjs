// Click test of an exported social brand. Usage: node src/factory/families/social/scripts/click-test.mjs <port> [screenshot-prefix]
// Run from the project root with the exported app already serving (next start -p <port>).
import puppeteer from "puppeteer-core";

const port = process.argv[2] || "3301";
const brand = process.argv[3] || "tumblr";
const B = "http://localhost:" + port;
const shot = process.argv[4] || "/downloads/social-" + brand;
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
const ok = (name, v, extra = "") => {
  res.push([name, !!v]);
  console.log(v ? "PASS" : "FAIL", name, extra);
};
const txt = () => page.evaluate(() => document.body.innerText);
const clickText = (t, nth = 0) =>
  page.evaluate(
    (t, nth) => {
      const els = [...document.querySelectorAll("body *")].filter((e) => e.children.length === 0 && (e.textContent || "").trim() === t && e.offsetParent !== null);
      const e = els[nth];
      if (!e) return false;
      e.click();
      return true;
    },
    t,
    nth,
  );
const route = async (href) => {
  await page.goto(B + href, { waitUntil: "load", timeout: 60000 });
  await sleep(600);
};

/* ---------------- mastodon flow ---------------- */
if (brand === "mastodon") {
  await route("/");
  const home = await txt();
  ok("home renders the composer placeholder", await page.evaluate(() => [...document.querySelectorAll("input")].some((i) => i.placeholder === "What is on your mind?")));
  ok("home shows post copy and counts", /cabinet featuring marquetry/.test(home) && /\b89\b/.test(home));
  ok("home shows real handles", /@tapirgirl@flipping\.rocks/.test(home));
  ok("home shows the trending rail", /#Monsterdon/.test(home) && /2,848 posts/.test(home));
  ok("home shows suggested follows", /Kevin Beaumont/.test(home));
  await page.screenshot({ path: `${shot}-home.png`, fullPage: false });

  await clickText("89");
  await sleep(400);
  ok("favourite toggles the count up", /\b90\b/.test(await txt()), "89 -> 90");

  const order = () =>
    page.evaluate(() => {
      const t = document.body.innerText;
      const a = t.indexOf("cabinet featuring marquetry");
      const b = t.indexOf("laws of physics");
      return a >= 0 && (b < 0 || a < b) ? "cabinet" : "physics";
    });
  const before = await order();
  await clickText("Hashtags");
  await sleep(400);
  const after = await order();
  ok("home tab switches the feed", before !== after, `${before} -> ${after}`);
  await clickText("Posts");
  await sleep(300);

  await clickText("Publish", 1);
  await sleep(400);
  ok("composer publishes", /Posted\./.test(await txt()));
  await clickText("Write another");
  await sleep(300);
  ok("composer resets", !/Posted\./.test(await txt()));

  await route("/explore");
  await page.type('input[aria-label="Search"]', "cabinet");
  await sleep(700);
  const filtered = await txt();
  ok("search keeps the matching post", /cabinet featuring marquetry/.test(filtered));
  ok("search hides the other posts", !/Commencement Bay/.test(filtered));
  await page.click('input[aria-label="Search"]');
  await page.keyboard.down("Control");
  await page.keyboard.press("KeyA");
  await page.keyboard.up("Control");
  await page.keyboard.press("Backspace");
  await sleep(600);
  ok("clearing search restores the list", /Commencement Bay/.test(await txt()));
  await page.screenshot({ path: `${shot}-explore.png` });

  await route("/post");
  const post = await txt();
  ok("post page shows the post body", /cabinet featuring marquetry/.test(post));
  ok("post page shows real replies", /marquetry fencing insects/.test(post));
  await clickText("Reply");
  await sleep(400);
  ok("reply confirms", /Reply added\./.test(await txt()));
  await page.screenshot({ path: `${shot}-post.png` });

  await route("/profile");
  const prof = await txt();
  ok("profile shows the official account", /Our mission is to connect the world/.test(prof) && /@Mastodon@mastodon\.social/.test(prof));
  ok("profile shows real counts", /878,927/.test(prof) && /November 2016/.test(prof));
  ok("profile shows the account's posts", /Plushtodon/.test(prof));
  await clickText("Replies");
  await sleep(400);
  ok("profile replies tab switches", /marquetry fencing insects/.test(await txt()));
  await clickText("Posts");
  await sleep(300);
  await page.screenshot({ path: `${shot}-profile.png` });

  await route("/login");
  const login = await txt();
  ok("sign-in shows the tagline", /Social networking that\u2019s not for sale\./.test(login));
  ok("sign-in shows both buttons", /Log in/.test(login) && /Sign up/.test(login));

  for (const r of ["/", "/explore", "/post", "/profile", "/login"]) {
    await route(r);
    const t = await txt();
    ok("route " + r + " renders", t.length > 200, `${t.length} chars`);
    ok("route " + r + " has no placeholder wording", !/\b(demo|sample|template|approximate|simulated)\b/i.test(t));
  }

  ok("no console or page errors", errs.length === 0, errs.slice(0, 3).join(" | "));
  await browser.close();
  const bad = res.filter((r) => !r[1]);
  console.log(`\n${res.length - bad.length}/${res.length} passed`);
  process.exit(bad.length ? 1 : 0);
}

/* ---------------- tumblr flow ---------------- */
/* home */
await route("/");
const home = await txt();
ok("home renders the post composer", await page.evaluate(() => [...document.querySelectorAll("input")].some((i) => i.placeholder === "New post")));
ok("home shows post copy and counts", /by Jerry Wei/.test(home) && /\b5,084\b/.test(home));
ok("home shows the trending rail", /#photography/.test(home) && /44M followers/.test(home));
ok("home shows real blog handles", /staff\.tumblr\.com/.test(home) && /pizza-thecat\.tumblr\.com/.test(home));
ok("home shows post tags", /#cherry blossoms/.test(home));
await page.screenshot({ path: `${shot}-home.png`, fullPage: false });

/* like toggle raises the count */
await clickText("5,084");
await sleep(400);
ok("like toggles the count up", /\b5,085\b/.test(await txt()), "5,084 -> 5,085");

/* composer posts and collapses */
const clickComposer = () =>
  page.evaluate(() => {
    const input = document.querySelector('input[placeholder="New post"]');
    if (!input) return false;
    const box = input.parentElement;
    const el = [...(box ?? document).querySelectorAll("*")].find((e) => e.children.length === 0 && (e.textContent || "").trim() === "New post" && e.offsetParent !== null);
    if (!el) return false;
    el.click();
    return true;
  });
await clickComposer();
await sleep(400);
ok("composer posts", /Posted\./.test(await txt()));
await clickComposer();
await sleep(400);
ok("composer resets", !/Posted\./.test(await txt()));

/* explore: tabs switch the lists */
await route("/explore");
const explore = await txt();
ok("explore shows trending posts", /Pears are like if apples had a Luigi/.test(explore));
ok("explore has both tabs", /Staff Picks/.test(explore) && /Trending/.test(explore));
await clickText("Staff Picks");
await sleep(500);
const picks = await txt();
ok("staff picks tab switches the list", /Finished pastel drawing of the lovely woodpigeons/.test(picks) && !/Pears are like if apples had a Luigi/.test(picks));
await clickText("Trending");
await sleep(400);
await page.screenshot({ path: `${shot}-explore.png` });

/* search filters live */
await page.type('input[aria-label="Search Tumblr"]', "pears");
await sleep(700);
const filtered = await txt();
ok("search keeps the matching post", /Pears are like if apples had a Luigi/.test(filtered));
ok("search hides the other posts", !/Otuka 2026/.test(filtered));
await page.click('input[aria-label="Search Tumblr"]');
await page.keyboard.down("Control");
await page.keyboard.press("KeyA");
await page.keyboard.up("Control");
await page.keyboard.press("Backspace");
await sleep(600);
ok("clearing search restores the list", /small silly kittens/.test(await txt()));

/* post page */
await route("/post");
const post = await txt();
ok("post page shows the post body", /AO3 is down for now/.test(post));
ok("post page shows the notes count", /27,073 notes/.test(post));
await clickText("Reply");
await sleep(400);
ok("reply confirms", /Reply added\./.test(await txt()));
await page.screenshot({ path: `${shot}-post.png` });

/* blog profile */
await route("/profile");
const prof = await txt();
ok("blog shows the staff blog", /Tumblr Staff/.test(prof) && /staff\.tumblr\.com/.test(prof));
ok("blog lists staff posts", /Premium just got better/.test(prof));
await page.screenshot({ path: `${shot}-profile.png` });

/* sign in */
await route("/login");
const login = await txt();
ok("sign-in shows both buttons", /Log in/.test(login) && /Sign up/.test(login));
ok("sign-in shows trending tags", /#photography/.test(login));

/* no stock placeholder wording anywhere */
for (const r of ["/", "/explore", "/post", "/profile", "/login"]) {
  await route(r);
  const t = await txt();
  ok("route " + r + " renders", t.length > 200, `${t.length} chars`);
  ok("route " + r + " has no placeholder wording", !/\b(demo|sample|template|approximate|simulated)\b/i.test(t));
}

ok("no console or page errors", errs.length === 0, errs.slice(0, 3).join(" | "));
await browser.close();
const bad = res.filter((r) => !r[1]);
console.log(`\n${res.length - bad.length}/${res.length} passed`);
process.exit(bad.length ? 1 : 0);
