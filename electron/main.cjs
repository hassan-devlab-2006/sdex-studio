// SDEX Studio desktop shell.
// The editor is the same Next app; this process gives it a window, a real project file on disk
// and the native window controls the title bar already draws. It never touches the document:
// it stores what the editor hands it and reads it back byte for byte.
const { app, BrowserWindow, clipboard, ipcMain, shell } = require("electron");
const path = require("node:path");
const fs = require("node:fs/promises");
const http = require("node:http");
const fsSync = require("node:fs");
const { spawn } = require("node:child_process");

const isDev = !app.isPackaged;
const DEV_URL = process.env.FORGE_DEV_URL || "http://localhost:3000";
// The editor server takes a port the operating system hands out, so a busy port is never a failure.
const FIXED_PORT = process.env.FORGE_PORT ? Number(process.env.FORGE_PORT) : 0;

let win = null;
let server = null;

/**
 * The window used to stay hidden until the editor server answered, so a server that never came up
 * left an invisible running process with nothing on screen. The window now opens immediately and
 * says what is happening, and the server's own output goes to a log we can read afterwards.
 */
const serverLog = () => path.join(app.getPath("userData"), "server.log");
function logLine(text) {
  try {
    fsSync.mkdirSync(path.dirname(serverLog()), { recursive: true });
    fsSync.appendFileSync(serverLog(), `[${new Date().toISOString()}] ${text}\n`);
  } catch { /* a log that cannot be written must never stop the app */ }
}

const esc = (value) => String(value).replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));

function logTail(max = 8000) {
  try {
    const text = fsSync.readFileSync(serverLog(), "utf8");
    return text.length > max ? text.slice(-max) : text;
  } catch {
    return "";
  }
}

/** Plain words for the person in front of the screen, with a code we can act on. */
function humanize(message) {
  const log = logTail(8000);
  let code = "SERVER_START_FAILED";
  let body = "Something went wrong while starting the editor's internal server. Try again. If it keeps happening, copy the log and send it to us.";
  if (/missing from the package/i.test(message)) {
    code = "SERVER_MISSING";
    body = "This installation is incomplete: the editor's internal server is not inside it. Reinstalling the app should fix it.";
  } else if (/EADDRINUSE/i.test(log)) {
    code = "PORT_IN_USE";
    body = "Another copy of SDEX Studio is already running, or another program is using the port it needs. Close the other copy and try again.";
  } else if (/ENOENT/i.test(log)) {
    code = "FILES_MISSING";
    body = "A file the editor needs is missing from this installation. Reinstalling the app should fix it.";
  } else if (/did not start in time|did not start/i.test(message)) {
    code = "SERVER_TIMEOUT";
    body = "The editor's internal server did not start in time. Try again. If it keeps happening, copy the log and send it to us.";
  } else if (/carries build|with build/i.test(message)) {
    code = "BUILD_MISMATCH";
    body = "The editor in this installation does not match the rest of the app, so it was stopped before it showed a half-old screen. Reinstalling the app lines the two up.";
  }
  return { title: "The editor could not start", body, code, technical: message, logPath: serverLog() };
}

/**
 * One screen for every way the app can fail to start, so the next failure does not need a new one.
 * Nothing here is a stack trace in a console nobody can see: plain words, a code, and three ways out.
 */
function shellPage({ title, body, code, technical, logPath }) {
  const detail = technical
    ? `<details style="margin:0 0 18px"><summary style="cursor:pointer;color:#8F8F9C;font-size:12px">Technical detail</summary><pre style="margin:8px 0 0;padding:10px 12px;border:1px solid #232329;border-radius:8px;background:#141416;color:#B9B9C3;font:11.5px/1.6 ui-monospace,SFMono-Regular,monospace;white-space:pre-wrap;word-break:break-word">${esc(technical)}</pre></details>`
    : "";
  const actions = code
    ? `<div style="display:flex;gap:8px;flex-wrap:wrap">
        <button id="retry" type="button" style="height:32px;padding:0 14px;border:0;border-radius:6px;background:#F4F4F7;color:#0B0B0D;font:600 12px ui-sans-serif,system-ui,sans-serif;cursor:pointer">Try again</button>
        <button id="copy" type="button" style="height:32px;padding:0 14px;border:1px solid #2C2C33;border-radius:6px;background:transparent;color:#F4F4F7;font:500 12px ui-sans-serif,system-ui,sans-serif;cursor:pointer">Copy the log</button>
        <button id="open" type="button" style="height:32px;padding:0 14px;border:1px solid #2C2C33;border-radius:6px;background:transparent;color:#F4F4F7;font:500 12px ui-sans-serif,system-ui,sans-serif;cursor:pointer">Open the log folder</button>
      </div>`
    : `<p style="margin:0;color:#5E5E6A;font-size:12px">This usually takes a few seconds.</p>`;
  const script = code
    ? `<script>
        const byId = (id) => document.getElementById(id);
        byId("retry").onclick = async () => {
          byId("retry").disabled = true;
          byId("retry").textContent = "Trying again…";
          const result = await window.forgeDesktop.recover("retry");
          if (!result || !result.ok) { byId("retry").disabled = false; byId("retry").textContent = "Try again"; }
        };
        byId("copy").onclick = async () => {
          const result = await window.forgeDesktop.recover("copyLog");
          byId("copy").textContent = result && result.ok ? "Log copied" : "Could not copy the log";
        };
        byId("open").onclick = () => window.forgeDesktop.recover("openLog");
      </script>`
    : "";
  const html = `<!doctype html><meta charset="utf-8"><title>SDEX Studio</title>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0B0B0D;color:#F4F4F7;font:13px/1.6 ui-sans-serif,system-ui,-apple-system,sans-serif">
  <div style="width:100%;max-width:560px;padding:32px">
    <p style="margin:0 0 18px;font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#5E5E6A">SDEX Studio</p>
    <h1 style="margin:0 0 8px;font-size:19px;font-weight:600;letter-spacing:-0.01em">${esc(title)}</h1>
    <p style="margin:0 0 18px;color:#A9A9B4">${esc(body)}</p>
    ${code ? `<p style="margin:0 0 18px;display:inline-block;padding:3px 8px;border:1px solid #232329;border-radius:4px;color:#8F8F9C;font:11px ui-monospace,SFMono-Regular,monospace">${esc(code)}</p>` : ""}
    ${detail}
    ${actions}
    ${code ? `<p style="margin:16px 0 0;color:#5E5E6A;font-size:11.5px;word-break:break-all">Log: ${esc(logPath)}</p>` : ""}
  </div>
  ${script}
</body>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

function waitForServer(url, timeoutMs = 30000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const tick = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve(true);
      });
      req.on("error", () => {
        if (Date.now() - started > timeoutMs) reject(new Error("the editor server did not start"));
        else setTimeout(tick, 250);
      });
    };
    tick();
  });
}

/**
 * The build id next wrote, stamped into the package at packaging time. The editor server is handed
 * it and asked for it back through /api/health, so a package that mixes two builds is caught here
 * instead of showing someone a half-old screen.
 */
function packagedBuildId() {
  const file = isDev
    ? path.join(__dirname, "..", ".next", "standalone", "build-id.txt")
    : path.join(process.resourcesPath, "app", "build-id.txt");
  try {
    return fsSync.readFileSync(file, "utf8").trim();
  } catch {
    return "";
  }
}

/** Ask the running editor which build it is. */
function readHealth(port, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const request = http.get({ host: "127.0.0.1", port, path: "/api/health", timeout: timeoutMs }, (response) => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => { body += chunk; });
      response.on("end", () => {
        try {
          resolve(JSON.parse(body));
        } catch {
          reject(new Error(`the editor health check returned no readable answer (status ${response.statusCode})`));
        }
      });
    });
    request.on("timeout", () => request.destroy(new Error("the editor health check did not answer in time")));
    request.on("error", reject);
  });
}

/**
 * Ask the operating system for a free port rather than scanning a list: bind port 0, read the port
 * it assigned, close, and hand that number to the editor server. Standard practice, no dependency.
 */
function freePort() {
  return new Promise((resolve, reject) => {
    const probe = require("node:net").createServer();
    probe.unref();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

async function startBundledServer() {
  const entry = path.join(process.resourcesPath, "app", "server.js");
  const buildId = packagedBuildId();
  logLine(`starting the editor server: ${entry}`);
  logLine(`package build id: ${buildId || "not stamped"}`);
  if (!fsSync.existsSync(entry)) throw new Error(`the editor server is missing from the package at ${entry}`);
  let lastError = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    let port;
    try {
      port = FIXED_PORT || (await freePort());
    } catch (error) {
      logLine(`no free port available: ${error instanceof Error ? error.message : String(error)}`);
      continue;
    }
    server = spawn(process.execPath, [entry], {
      env: { ...process.env, PORT: String(port), HOSTNAME: "127.0.0.1", ELECTRON_RUN_AS_NODE: "1", NODE_ENV: "production", ...(buildId ? { FORGE_BUILD_ID: buildId } : {}) },
      stdio: ["ignore", "pipe", "pipe"],
    });
    server.stdout.on("data", (chunk) => logLine(`server out: ${String(chunk).trimEnd()}`));
    server.stderr.on("data", (chunk) => logLine(`server err: ${String(chunk).trimEnd()}`));
    server.on("error", (error) => logLine(`server failed to spawn on port ${port}: ${error && error.message}`));
    server.on("exit", (code, signal) => logLine(`server on port ${port} exited: code ${code} signal ${signal}`));
    try {
      await waitForServer(`http://127.0.0.1:${port}/`, 90000);
      logLine(`server answered on port ${port}`);
      const health = await readHealth(port);
      const served = String((health && health.buildId) || "unknown");
      logLine(`health: ok=${health && health.ok} buildId=${served} expected=${buildId || "unset"}`);
      if (!health || health.ok !== true) throw new Error("The editor answered, but its health check did not report it ready.");
      if (buildId && served !== buildId) {
        throw new Error(`The editor answered with build ${served}, but this app carries build ${buildId}. Reinstall the app to line them up.`);
      }
      return `http://127.0.0.1:${port}/`;
    } catch (error) {
      lastError = error;
      logLine(`server on port ${port} did not answer: ${error instanceof Error ? error.message : String(error)}`);
      try { server.kill(); } catch { /* it may already be gone */ }
    }
  }
  throw lastError ?? new Error("the editor server did not start on any free port");
}

/**
 * Does the editor answer at this address? Used to decide which of the two ways in is the one that
 * is actually running: a dev server someone started, or the server this app starts itself.
 */
function answers(url, timeoutMs = 1500) {
  return new Promise((resolve) => {
    let target;
    try {
      target = new URL("/api/health", url);
    } catch {
      resolve(false);
      return;
    }
    const request = http.get(target, { timeout: timeoutMs }, (response) => {
      response.resume();
      resolve(response.statusCode >= 200 && response.statusCode < 500);
    });
    request.on("timeout", () => {
      request.destroy();
      resolve(false);
    });
    request.on("error", () => resolve(false));
  });
}

/** A dev run uses the dev server; a packaged run starts its own. Each falls back to the other. */
async function resolveEditorUrl() {
  if (isDev) {
    if (await answers(DEV_URL)) return DEV_URL;
    logLine(`no dev server at ${DEV_URL}; starting the server from this checkout`);
    return startBundledServer();
  }
  try {
    return await startBundledServer();
  } catch (error) {
    if (await answers(DEV_URL)) {
      logLine(`the packaged server did not start; using the dev server at ${DEV_URL}`);
      return DEV_URL;
    }
    throw error;
  }
}

async function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    backgroundColor: "#0c0c0e",
    // The app draws its own title bar, menu bar and window buttons.
    frame: false,
    titleBarStyle: "hidden",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
    },
  });

  win.once("ready-to-show", () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });

  await win.loadURL(shellPage({ title: "Starting SDEX Studio", body: "The window is up. The editor starts behind it.", code: "", technical: "", logPath: serverLog() }));
  try {
    const url = await resolveEditorUrl();
    await win.loadURL(url);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logLine(`the editor did not start: ${message}`);
    await win.loadURL(shellPage(humanize(message)));
  }
}

/** Retry, copy the log, or open its folder: the three things a stuck person can actually do. */
ipcMain.handle("forge:recover", async (_event, action) => {
  if (action === "retry") {
    try {
      if (server && !server.killed) { try { server.kill(); } catch { /* it may already be gone */ } }
      const url = await startBundledServer();
      if (win) await win.loadURL(url);
      return { ok: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logLine(`retry failed: ${message}`);
      if (win) await win.loadURL(shellPage(humanize(message)));
      return { ok: false, message };
    }
  }
  if (action === "copyLog") {
    const text = logTail(20000);
    clipboard.writeText(text || "SDEX Studio wrote no log for this run.");
    return { ok: true, bytes: text.length };
  }
  if (action === "openLog") {
    try { shell.showItemInFolder(serverLog()); return { ok: true }; } catch { return { ok: false }; }
  }
  return { ok: false };
});

ipcMain.handle("forge:window", (event, action) => {
  const w = BrowserWindow.fromWebContents(event.sender);
  if (!w) return { ok: false };
  if (action === "minimize") w.minimize();
  else if (action === "maximize") (w.isMaximized() ? w.unmaximize() : w.maximize());
  else if (action === "close") w.close();
  return { ok: true, maximized: w.isMaximized() };
});

ipcMain.handle("forge:store:load", () => readStore());
ipcMain.handle("forge:store:save", async (_event, payload) => writeStore(payload ?? {}));
ipcMain.handle("forge:store:clear", async () => {
  try {
    await fs.rm(storeFile(), { force: true });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "the project file could not be removed" };
  }
});
ipcMain.handle("forge:store:path", () => storeFile());
ipcMain.handle("forge:app:versions", () => ({
  app: app.getVersion(),
  projectFormat: 1,
  exportFormat: 1,
  electron: process.versions.electron,
  chrome: process.versions.chrome,
  node: process.versions.node,
}));

// A crash in the shell must leave a file behind and keep the window alive, not vanish silently.
process.on("uncaughtException", (error) => {
  logLine(`uncaught exception: ${error && error.stack ? error.stack : String(error)}`);
});
process.on("unhandledRejection", (reason) => {
  logLine(`unhandled rejection: ${reason instanceof Error ? (reason.stack || reason.message) : String(reason)}`);
});

// One app, one writer per project. A second launch focuses the first window instead of opening
// a second owner of the same files.
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  app.whenReady().then(createWindow);
}
app.on("window-all-closed", () => {
  if (server) server.kill();
  if (process.platform !== "darwin") app.quit();
});
app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) void createWindow();
});
