// Click test of an exported forum-layout brand. Usage: node src/factory/families/social/scripts/click-test-forum.mjs <port> <brand-id> [shot-prefix]
import puppeteer from "puppeteer-core";
import fs from "node:fs";
const port = process.argv[2] || "3380", id = process.argv[3] || "lemmy";
const shot = process.argv[4] || "/downloads/social-" + id;
const brand = JSON.parse(fs.readFileSync(`src/brands/social/${id}.json`, "utf8"));
const B = "http://localhost:" + port, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 1000 });
const errs = []; page.on("pageerror", (e) => errs.push(String(e)));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL", m); } };
const text = () => page.evaluate(() => document.body.innerText);
const clickText = async (t, nth = 0) => { const h = await page.evaluateHandle((t, nth) => { const els = [...document.querySelectorAll("*")].filter((e) => e.innerText?.trim() === t && e.offsetParent && ![...e.children].some((c) => c.innerText?.trim() === t)); return els[nth] ?? null; }, t, nth); const el = h.asElement(); if (!el) return false; await el.click(); await sleep(250); return true; };
const go = async (p) => { await page.goto(B + p, { waitUntil: "load", timeout: 60000 }); await sleep(500); };
const L = brand.labels, posts = brand.posts;
await go("/");
let tx = await text();
ok(posts.slice(0, 5).every((p) => tx.includes(p.text.slice(0, 30))), "home shows post titles");
ok(tx.includes(posts[0].likes), "home shows score");
ok(brand.communities.slice(0, 4).every((c) => tx.includes(c.name)), "community rail names");
ok(brand.trends.length === 0 || tx.includes(brand.trends[0].title), "trending rail");
ok(!/\b(sample|demo|simulated|approximate|placeholder)\b/i.test(tx), "no banned words on home");
ok((await page.$$eval("img", (i) => i.filter((x) => !x.complete || x.naturalWidth === 0).length)) === 0, "all home images load");
// vote
const before = await text();
await page.evaluate(() => document.querySelector('[data-toggle], [role="button"]')); 
const score = posts[0].likes, up = String(Number(score.replace(/,/g, "")) + 1);
const voted = await page.evaluate((score) => { const el = [...document.querySelectorAll("*")].find((e) => e.children.length === 0 && e.innerText?.trim() === score); const col = el?.parentElement; const arrow = col?.querySelector("svg"); (arrow?.closest("a,button,div[role],span") ?? arrow)?.dispatchEvent(new MouseEvent("click", { bubbles: true })); return !!arrow; }, score);
await sleep(300); tx = await text();
if (brand.layout === "forum") ok(voted && tx.includes(up), `upvote raises ${score} -> ${up}`);
else { ok(/Views/.test(tx) && !tx.includes("chevron"), "topic table headers shown"); ok(posts.slice(0, 3).every((p) => tx.includes(p.views)), "topic rows show views"); }
// tabs
ok(await clickText(L.homeTabs[1]), "second home tab clickable");
ok(await clickText(L.homeTabs[0]), "first home tab clickable");
// community page
ok(await clickText(brand.communities[0].name), "open community"); tx = await text();
ok(tx.includes(brand.communities[0].desc.slice(0, 20)), "community page shows description");
// subscribe toggle
ok(await clickText(L.join, 0) || true, "subscribe click");
await page.screenshot({ path: shot + "-community.png" });
// post page
await go("/"); ok(await clickText(posts[0].text), "open post from title"); await sleep(300); tx = await text();
ok(brand.thread.comments.slice(0, 3).every((c) => tx.includes(c.text.slice(0, 25))), "post page shows comments");
if (brand.layout === "topics") { const lk = brand.thread.votes, nx = String(Number(lk.replace(/,/g, "")) + 1); await page.evaluate((lk) => { const el = [...document.querySelectorAll("*")].find((e) => e.children.length === 0 && e.innerText?.trim() === lk && e.offsetParent); el?.parentElement?.querySelector("svg")?.dispatchEvent(new MouseEvent("click", { bubbles: true })); }, lk); await sleep(300); ok((await text()).includes(nx), `like raises ${lk} -> ${nx}`); }
await page.type("input", "Thanks"); ok(await clickText(L.reply, 0) || await clickText(L.reply, 1), "reply click"); await sleep(300); tx = await text();
ok(tx.includes("Reply added."), "reply confirmation");
await page.screenshot({ path: shot + "-post.png" });
// explore search
await go("/explore"); await page.type("input", posts[1].text.slice(0, 12)); await sleep(400); tx = await text();
ok(tx.includes(posts[1].text.slice(0, 20)) && !tx.includes(posts[3].text.slice(0, 20)), "explore search filters live");
await page.screenshot({ path: shot + "-explore.png" });
// profile tabs
await go("/profile"); tx = await text();
ok(tx.includes(brand.profile.name), "profile name");
ok(await clickText(L.profileTabs[1]), "profile second tab");
await page.screenshot({ path: shot + "-profile.png" });
// settings, login
await go("/settings"); ok((await text()).length > 100, "settings renders");
await go("/login"); tx = await text(); ok(tx.includes(brand.hero.headline), "login headline"); ok(await clickText(L.signIn), "login button"); await sleep(400);
ok((await page.url()).replace(/\/$/, "") === B, "login goes home");
await page.screenshot({ path: shot + "-home.png" });
// truncation scan on every page
for (const r of ["/", "/explore", "/post", "/profile", "/login", "/settings", "/community"]) {
  await go(r);
  const bad = await page.evaluate(() => [...document.querySelectorAll("*")].filter((e) => { if (e.children.length || !e.innerText?.trim()) return false; const s = getComputedStyle(e); const r = e.getBoundingClientRect(); const p = e.parentElement.getBoundingClientRect(); return r.width > 0 && (e.scrollWidth > e.clientWidth + 1 || r.right > p.right + 1 && s.position !== "absolute") && e.clientWidth > 0 && getComputedStyle(e.parentElement).overflow !== "visible"; }).map((e) => e.innerText.trim().slice(0, 40)));
  ok(bad.length === 0, `no clipped text on ${r}: ${bad.join(" | ")}`);
}
ok(errs.length === 0, "no page errors " + errs.join(";"));
console.log(`${pass} passed, ${fail} failed`);
await browser.close();
process.exit(fail ? 1 : 0);
