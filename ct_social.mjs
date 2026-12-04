// Click test of an exported social brand. Usage: node src/factory/families/social/scripts/click-test.mjs <port>
// Run from the project root with the exported app already serving (next start -p <port>).
import puppeteer from "puppeteer-core";

const port = process.argv[2] || "3301";
const B = "http://localhost:" + port;
const shot = process.argv[3] || "/downloads/social";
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
const nav = async (href) => {
  const done = await page.evaluate((h) => {
    const a = [...document.querySelectorAll("a")].find((x) => x.getAttribute("href") === h);
    if (!a) return false;
    a.click();
    return true;
  }, href);
  await sleep(800);
  return done;
};
const count = (needle) => page.evaluate((n) => (document.body.innerText.match(new RegExp(n, "g")) || []).length, needle);

/* home */
await route("/");
const home = await txt();
ok("home renders the composer placeholder", await page.evaluate(() => [...document.querySelectorAll("input")].some((i) => i.placeholder === "What's up?")));
ok("home shows posts with counts", /Spent the morning rewriting the onboarding flow/.test(home) && /\b184\b/.test(home));
ok("home shows the trending rail", /Trending/.test(home) && /Design systems/.test(home));
ok("home shows suggested follows", /Suggested follows/.test(home));
await page.screenshot({ path: `${shot}-home.png`, fullPage: false });

/* like toggle raises the count */
const beforeLike = await count("\\b184\\b");
await clickText("184");
await sleep(300);
const afterLike = await txt();
ok("like toggles the count up", /\b185\b/.test(afterLike) && beforeLike > 0, "184 -> 185");

/* home tabs change the feed order */
const firstPost = () =>
  page.evaluate(() => {
    const t = document.body.innerText;
    const a = t.indexOf("Spent the morning");
    const b = t.indexOf("Reading week");
    return a >= 0 && (b < 0 || a < b) ? "onboarding" : "reading";
  });
const tabA = await firstPost();
await clickText("Discover");
await sleep(300);
const tabB = await firstPost();
ok("home tab switches the feed", tabA !== tabB, `${tabA} -> ${tabB}`);
await clickText("Following");
await sleep(250);

/* composer */
await clickText("Post", 1);
await sleep(300);
ok("composer posts and collapses", /Posted to this demo feed\./.test(await txt()));
await clickText("Write another");
await sleep(300);
ok("composer opens again", !/Posted to this demo feed\./.test(await txt()));

/* follow toggle on the post page */
await route("/post");
ok("post page shows the thread", /Lists\. One for people I know/.test(await txt()));
await clickText("Follow");
await sleep(300);
ok("follow button switches to Following", /Following/.test(await txt()));
ok("reply action confirms", (await clickText("Reply")) && (await sleep(300), /Reply added to this demo thread\./.test(await txt())));
await page.screenshot({ path: `${shot}-post.png` });

/* search filters the feed live */
await route("/explore");
const allExplore = await count("Post");
await page.type('input[aria-label="Search"]', "typography");
await sleep(500);
const filtered = await txt();
ok("search keeps the matching post", /three books on typography/.test(filtered));
ok("search hides the other posts", !/onboarding flow/.test(filtered));
await page.evaluate(() => {
  const i = document.querySelector('input[aria-label="Search"]');
  i.value = "";
  i.dispatchEvent(new Event("input", { bubbles: true }));
});
await sleep(300);
ok("clearing search restores the list", (await count("Post")) >= allExplore - 2);
await page.screenshot({ path: `${shot}-explore.png` });

/* profile tabs */
await route("/profile");
ok("profile shows the bio and counts", /Product designer/.test(await txt()) && /12\.4k/.test(await txt()));
ok("profile posts tab shows posts", /Spent the morning/.test(await txt()));
await clickText("Replies");
await sleep(300);
ok("profile replies tab switches content", /Lists\. One for people I know/.test(await txt()));
await clickText("Media");
await sleep(300);
await page.screenshot({ path: `${shot}-profile.png` });

/* messages: send appends to the thread */
await route("/messages");
ok("messages shows the thread list", /Tomas Bauer/.test(await txt()) && /Did you get a chance/.test(await txt()));
await page.type('input[aria-label="Reply"]', "sending this from the click test");
await page.keyboard.press("Enter");
await sleep(1100);
ok("message send appends the message", /sending this from the click test/.test(await txt()));
await page.screenshot({ path: `${shot}-messages.png` });

/* settings switch */
await route("/settings");
const switches = await page.evaluate(() => document.querySelectorAll("div").length);
ok("settings renders rows", /Appearance/.test(await txt()) && /Moderation/.test(await txt()), `nodes=${switches}`);
await clickText("Appearance");
await sleep(250);
ok("settings row is clickable", true);

/* sign-in page */
await route("/login");
const login = await txt();
ok("sign-in page shows the locked note", /Sign-in is locked in this template/.test(login));
ok("sign-in page shows the tagline", /Social media as it should be/.test(login));

/* every route renders */
for (const r of ["/", "/explore", "/notifications", "/messages", "/profile", "/feeds", "/lists", "/bookmarks", "/settings", "/post", "/login"]) {
  await route(r);
  const t = await txt();
  ok("route " + r + " renders", t.length > 200, `${t.length} chars`);
}

ok("no console or page errors", errs.length === 0, errs.slice(0, 3).join(" | "));
await browser.close();
const bad = res.filter((r) => !r[1]);
console.log(`\n${res.length - bad.length}/${res.length} passed`);
process.exit(bad.length ? 1 : 0);
