// SDEX Studio desktop shell.
// The editor is the same Next app; this process gives it a window, a real project file on disk
// and the native window controls the title bar already draws. It never touches the document:
// it stores what the editor hands it and reads it back byte for byte.
const { app, BrowserWindow, clipboard, dialog, ipcMain, screen, shell } = require("electron");
const path = require("node:path");
const fs = require("node:fs/promises");
const http = require("node:http");
const fsSync = require("node:fs");
const { spawn } = require("node:child_process");
const { waitForServer } = require("./wait-for-server.cjs");
const { createAgentDirect } = require("./agent-direct.cjs");

const isDev = !app.isPackaged;
const DEV_URL = process.env.FORGE_DEV_URL || "http://127.0.0.1:3100";
// The editor server takes a port the operating system hands out, so a busy port is never a failure.
const FIXED_PORT = process.env.FORGE_PORT ? Number(process.env.FORGE_PORT) : 0;

let win = null;
let server = null;

/** The origins this window may show: the dev server, and each server this app started itself. */
const originOf = (value) => { try { return new URL(value).origin; } catch { return ""; } };
const ownOrigins = new Set([originOf(DEV_URL)].filter(Boolean));

// Projects live where the person can find them: Documents\SDEX Projects. Settings and caches
// belong in APPDATA, export staging in LOCALAPPDATA; neither is the project folder.
function projectsDir() {
  const docs = app.getPath("documents");
  return path.join(docs, "SDEX Projects");
}
const storeFile = () => path.join(projectsDir(), "projects.json");
const backupFile = () => path.join(projectsDir(), "projects.backup.json");

/** Typed failures: the UI shows a different, plain message for each of these. */
const codeOf = (error) => {
  const code = error && error.code;
  if (code === "ENOSPC") return "DISK_FULL";
  if (code === "EBUSY" || code === "EPERM" || code === "EACCES") return "FILE_BUSY";
  return "WRITE_FAILED";
};

/** Windows holds files open: Defender, the search indexer and OneDrive all do it. Retry, don't fail. */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function withRetry(what, attempts = 6) {
  let last;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await what();
    } catch (error) {
      last = error;
      const code = error && error.code;
      if (code !== "EPERM" && code !== "EBUSY" && code !== "EACCES") throw error;
      await sleep(50 * 2 ** i);
    }
  }
  throw last;
}

async function readStore() {
  const parse = (raw) => {
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.projects)) throw new Error("INVALID_PROJECT");
    return { projects: parsed.projects, ui: parsed.ui ?? null };
  };
  try {
    return parse(await fs.readFile(storeFile(), "utf8"));
  } catch (error) {
    if (error && error.code === "ENOENT") return { projects: [], ui: null };
    // A half-written or damaged main file falls back to the last known-good copy.
    try {
      const back = parse(await fs.readFile(backupFile(), "utf8"));
      return { projects: back.projects, ui: back.ui, recovered: true };
    } catch {
      return { projects: [], ui: null, error: codeOf(error) };
    }
  }
}

/**
 * Save protocol: write a temp file in the same directory, flush it, read it back and compare,
 * move the current file aside as the backup, then replace atomically. Nothing is reported saved
 * until the bytes on disk match what we meant to write. A failure at any step leaves the previous
 * file in place.
 */
async function writeStore(payload) {
  const dir = projectsDir();
  await fs.mkdir(dir, { recursive: true });
  const target = storeFile();
  const tmp = `${target}.${process.pid}.tmp`;
  const body = JSON.stringify({ projects: payload.projects ?? [], ui: payload.ui ?? null });
  if (!Array.isArray(payload.projects)) return { ok: false, code: "INVALID_PROJECT", error: "the projects payload was not a list" };
  try {
    await withRetry(async () => {
      await fs.writeFile(tmp, body, "utf8");
      const fh = await fs.open(tmp, "r+");
      await fh.sync();
      await fh.close();
      const back = await fs.readFile(tmp, "utf8");
      if (back !== body) throw Object.assign(new Error("the temp file did not read back"), { code: "ESHORTREAD" });
    });
    // Keep one previous known-good copy before replacing the live file.
    await withRetry(async () => {
      try {
        await fs.copyFile(target, backupFile());
      } catch (error) {
        if (!error || error.code !== "ENOENT") throw error;
      }
    });
    await withRetry(async () => {
      await fs.rename(tmp, target);
    });
    const back = await fs.readFile(target, "utf8");
    if (back !== body) return { ok: false, code: "WRITE_FAILED", error: "the file was written but did not read back" };
    return { ok: true, bytes: Buffer.byteLength(body), path: target };
  } catch (error) {
    try { await fs.rm(tmp, { force: true }); } catch { /* the temp file is disposable */ }
    return { ok: false, code: codeOf(error), error: error instanceof Error ? error.message : "the project file could not be written" };
  }
}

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

/** Stop a child and wait until it has really exited, so its port is free before anyone reuses it. */
function stopServer(child, timeoutMs = 5000) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null || child.signalCode !== null) { resolve(); return; }
    const timer = setTimeout(() => { try { child.kill("SIGKILL"); } catch { /* already gone */ } }, timeoutMs);
    child.once("exit", () => { clearTimeout(timer); resolve(); });
    try { child.kill(); } catch { clearTimeout(timer); resolve(); }
  });
}

/**
 * One start at a time. Picking a port and starting the server on it are two steps, so two callers
 * (the first launch and a retry button) used to interleave and fight over the same server and port.
 * Every caller now waits for the one before it, and a previous server is gone before the next starts.
 */
let startQueue = Promise.resolve();
function startBundledServer() {
  const run = startQueue.then(async () => {
    await stopServer(server);
    return startBundledServerNow();
  });
  startQueue = run.then(() => undefined, () => undefined);
  return run;
}

async function startBundledServerNow() {
  const serverRoot = isDev
    ? path.resolve(__dirname, "..", ".next", "standalone")
    : path.join(process.resourcesPath, "app");
  const entry = path.join(serverRoot, "server.js");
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
      // Next resolves its public/static trees from cwd. Shortcuts and Store launches do not
      // guarantee the caller's working directory, so anchor it to the bundled server itself.
      cwd: serverRoot,
      env: {
        ...process.env,
        PORT: String(port),
        HOSTNAME: "127.0.0.1",
        ELECTRON_RUN_AS_NODE: "1",
        NODE_ENV: "production",
        // The package directory is read-only (an MSIX lives under C:\Program Files\WindowsApps),
        // so the server must never write next to itself. Hand it a folder we know it may write.
        FORGE_DATA_DIR: path.join(app.getPath("userData"), "forge-data"),
        ...(buildId ? { FORGE_BUILD_ID: buildId } : {}),
      },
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
      ownOrigins.add(`http://127.0.0.1:${port}`);
      return `http://127.0.0.1:${port}/`;
    } catch (error) {
      lastError = error;
      logLine(`server on port ${port} did not answer: ${error instanceof Error ? error.message : String(error)}`);
      await stopServer(server);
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
      // A 404 or 500 is a server that is up but not ours: only a success counts as healthy.
      resolve(response.statusCode >= 200 && response.statusCode < 300);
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
  // A window larger than the display puts its own caption buttons past the right edge of the screen,
  // which is how a 1440-wide window on a 1024-wide desktop looked like an app with no close button.
  const work = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({
    width: Math.min(1440, work.width),
    height: Math.min(900, work.height),
    minWidth: Math.min(1100, work.width),
    minHeight: Math.min(700, work.height),
    show: false,
    backgroundColor: "#0c0c0e",
    // The app draws its own title bar and menu bar. The window keeps its frame, because Windows only
    // draws the native caption buttons (minimize, maximize, close) when there is one: with frame
    // false the overlay is ignored and the window ships with no way to close it.
    titleBarStyle: "hidden",
    titleBarOverlay: { color: "#101216", symbolColor: "#a0a8b5", height: 32 },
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
  // The window itself must not leave our own origins either (a link, a redirect, a script setting
  // location). Anything else is cancelled and, when it is a web address, opened in the browser.
  const keepOnOurOrigins = (event, url) => {
    if (ownOrigins.has(originOf(url))) return;
    event.preventDefault();
    if (/^https?:/i.test(url)) shell.openExternal(url);
  };
  win.webContents.on("will-navigate", keepOnOurOrigins);
  win.webContents.on("will-redirect", keepOnOurOrigins);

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

ipcMain.handle("forge:project:choose-folder", async (event) => {
  const owner = BrowserWindow.fromWebContents(event.sender);
  if (!owner || owner !== win || owner.isDestroyed()) return { ok: false, error: "window unavailable" };
  try {
    const result = await dialog.showOpenDialog(owner, {
      title: "Choose a project folder",
      buttonLabel: "Choose folder",
      defaultPath: app.getPath("home"),
      properties: ["openDirectory"],
    });
    if (result.canceled || !result.filePaths[0]) return { ok: true, canceled: true };
    return { ok: true, canceled: false, path: result.filePaths[0] };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "folder picker unavailable" };
  }
});

/** Retry, copy the log, or open its folder: the three things a stuck person can actually do. */
ipcMain.handle("forge:recover", async (_event, action) => {
  if (action === "retry") {
    try {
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

/**
 * A picture of the window, for the agent's own eyes.
 *
 * The agent can read the tree, and a tree is not the same as the page: spacing, contrast and what a
 * section actually looks like are only in the pixels. The capture is taken here because only the
 * desktop shell can ask Chromium for it, and it is returned as a data URL so the page can hand it to
 * a model without a file ever landing on disk.
 */
ipcMain.handle("forge:capture", async (event, options) => {
  const w = BrowserWindow.fromWebContents(event.sender);
  if (!w) return { ok: false, error: "no window to capture" };
  try {
    const image = await w.webContents.capturePage();
    const maxWidth = Math.max(320, Math.min(1600, Number(options?.maxWidth) || 800));
    const size = image.getSize();
    const resized = size.width > maxWidth ? image.resize({ width: maxWidth, quality: "good" }) : image;
    // JPEG at 70 is the smallest thing that still shows a layout: a PNG of a full page is megabytes
    // of base64 in every turn, which costs tokens and latency for detail the model cannot use.
    return { ok: true, dataUrl: `data:image/jpeg;base64,${resized.toJPEG(60).toString("base64")}`, width: resized.getSize().width, height: resized.getSize().height };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "the window could not be captured" };
  }
});

/**
 * Direct provider mode: the main process asks the provider itself, so a turn does not have to enter
 * the local Next server and be proxied back out. The key is read from a file beside the app's
 * settings and never handed to the page; the request body is the renderer's, built with the same code
 * the route uses, so both paths ask the same question.
 */
const agentDirect = createAgentDirect({ userDataDir: app.getPath("userData") });
ipcMain.handle("forge:agent:key-status", () => agentDirect.status());
ipcMain.handle("forge:agent:key-save", (_event, payload) => agentDirect.saveKey(payload ?? {}));
ipcMain.handle("forge:agent:key-clear", () => agentDirect.clearKey());
ipcMain.handle("forge:agent:cancel", (_event, id) => agentDirect.cancel(id));
ipcMain.handle("forge:agent:stream", async (event, payload) => {
  const id = payload && typeof payload.id === "string" ? payload.id : "";
  if (!id || !payload || !payload.body) return { ok: false, error: "nothing to send" };
  // The turn runs after this returns: the deltas arrive on the stream channel as they come.
  void agentDirect.stream(id, payload.body, (frame) => {
    if (!event.sender.isDestroyed()) event.sender.send("forge:agent:stream", { id, frame });
  });
  return { ok: true };
});

/**
 * A linked folder: the shell reads and writes the files the project is bound to. The renderer never
 * gets a filesystem handle - it asks for a folder, gets the sources, and asks for a file to be written.
 */
ipcMain.handle("forge:folder:pick", async () => {
  const result = await dialog.showOpenDialog(win ?? undefined, { properties: ["openDirectory"] });
  if (result.canceled || !result.filePaths[0]) return { ok: false };
  return { ok: true, path: result.filePaths[0] };
});

ipcMain.handle("forge:folder:read", async (_event, root) => {
  const folder = require("./linked-folder.cjs");
  try {
    return { ok: true, ...(await folder.readLinkedFolder(String(root))) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "the folder could not be read" };
  }
});

ipcMain.handle("forge:folder:write", async (_event, payload) => {
  const folder = require("./linked-folder.cjs");
  const nodePath = require("node:path");
  const root = payload && typeof payload.root === "string" ? payload.root : "";
  const file = payload && typeof payload.path === "string" ? payload.path : "";
  if (!root || !file) return { ok: false, error: "nothing to write" };
  // The path must stay inside the folder that was linked: a relative path never climbs out of it.
  const resolvedRoot = nodePath.resolve(root);
  const target = nodePath.resolve(resolvedRoot, file);
  if (target !== resolvedRoot && !target.startsWith(resolvedRoot + nodePath.sep)) {
    return { ok: false, error: "that path is outside the linked folder" };
  }
  try {
    const result = await folder.writeAtomic(target, String(payload.content ?? ""));
    return result.ok ? { ok: true } : { ok: false, error: result.error };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "the write failed" };
  }
});

/**
 * Watch the linked folder and tell the renderer it changed. One watcher per window and folder; asking
 * again replaces it, so a project switch cannot leave an old one reporting into a closed page.
 */
const folderWatchers = new Map();
ipcMain.handle("forge:folder:watch", async (event, root) => {
  const folder = require("./linked-folder.cjs");
  if (typeof root !== "string" || !root) return { ok: false, error: "nothing to watch" };
  for (const [key, watcher] of folderWatchers) {
    await watcher.close().catch(() => {});
    folderWatchers.delete(key);
  }
  try {
    const sender = event.sender;
    const watcher = folder.watchLinkedFolder(root, (change) => {
      if (!sender.isDestroyed()) sender.send("forge:folder:changed", change);
    });
    folderWatchers.set(root, watcher);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "the folder could not be watched" };
  }
});

ipcMain.handle("forge:folder:unwatch", async () => {
  for (const [key, watcher] of folderWatchers) {
    await watcher.close().catch(() => {});
    folderWatchers.delete(key);
  }
  return { ok: true };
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
