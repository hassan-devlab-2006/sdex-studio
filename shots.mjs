import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--disable-dev-shm-usage"] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
await p.goto("http://127.0.0.1:3100/", { waitUntil: "networkidle2", timeout: 60000 });
await new Promise((r) => setTimeout(r, 2000));
await p.evaluate(() => {
  const input = document.querySelector("input");
  if (!input) return;
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  setter.call(input, "hamza");
  input.dispatchEvent(new Event("input", { bubbles: true }));
  const btn = [...document.querySelectorAll("button")].find((n) => /continue/i.test(n.textContent || ""));
  if (btn) btn.click();
});
await new Promise((r) => setTimeout(r, 5000));
await p.evaluate(() => {
  const btn = [...document.querySelectorAll("button")].find((n) => /start building/i.test(n.textContent || ""));
  if (btn) btn.click();
});
await new Promise((r) => setTimeout(r, 3000));
await p.evaluate(() => {
  const btn = [...document.querySelectorAll("button")].find((n) => /فهمت|got it/i.test((n.textContent || "").trim()));
  if (btn) btn.click();
});
await new Promise((r) => setTimeout(r, 2000));
await p.keyboard.press("Escape");
await new Promise((r) => setTimeout(r, 700));
await p.mouse.click(104, 453);
await new Promise((r) => setTimeout(r, 2200));
const state = await p.evaluate(() => ({ selected: !document.body.innerText.includes("Nothing is selected") }));
await p.keyboard.press("Escape");
await new Promise((r) => setTimeout(r, 500));
await p.screenshot({ path: "/tmp/shot-editor4.png" });
const opened = await p.evaluate(() => { const btn = [...document.querySelectorAll("button")].find((n) => /^agent$/i.test((n.textContent || "").trim())); if (btn) { btn.click(); return true; } return false; });
await new Promise((r) => setTimeout(r, 3000));
await p.screenshot({ path: "/tmp/shot-agent-clean.png" });
console.log(JSON.stringify({ ...state, opened }));
await b.close();
