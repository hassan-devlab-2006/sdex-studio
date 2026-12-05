// SDEX Studio desktop shell.
// The editor is the same Next app; this process gives it a window, a real project file on disk
// and the native window controls the title bar already draws. It never touches the document:
// it stores what the editor hands it and reads it back byte for byte.
const { app, BrowserWindow, ipcMain, shell } = require("electron");
const path = require("node:path");
const fs = require("node:fs/promises");
const http = require("node:http");
const fsSync = require("node:fs");
const { spawn } = require("node:child_process");

const isDev = !app.isPackaged;
const DEV_URL = process.env.FORGE_DEV_URL || "http://localhost:3000";
const PORT = Number(process.env.FORGE_PORT || 4317);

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

function splashUrl(title, body) {
  const safe = String(body).replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c]));
  const html = `<!doctype html><meta charset="utf-8"><title>SDEX Studio</title><body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#0B0B0D;color:#F4F4F7;font:13px/1.6 ui-sans-serif,system-ui,-apple-system,sans-serif"><div style="max-width:520px;padding:32px"><h1 style="font-size:15px;font-weight:600;margin:0 0 8px">${title}</h1><p style="margin:0;color:#8F8F9C;word-break:break-word">${safe}</p></div></body>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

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

async function startBundledServer() {
  const entry = path.join(process.resourcesPath, "app", "server.js");
  logLine(`starting the editor server: ${entry}`);
  if (!fsSync.existsSync(entry)) throw new Error(`the editor server is missing from the package at ${entry}`);
  server = spawn(process.execPath, [entry], {
    env: { ...process.env, PORT: String(PORT), HOSTNAME: "127.0.0.1", ELECTRON_RUN_AS_NODE: "1", NODE_ENV: "production" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", (chunk) => logLine(`server out: ${String(chunk).trimEnd()}`));
  server.stderr.on("data", (chunk) => logLine(`server err: ${String(chunk).trimEnd()}`));
  server.on("error", (error) => logLine(`server failed to spawn: ${error && error.message}`));
  server.on("exit", (code, signal) => logLine(`server exited: code ${code} signal ${signal}`));
  await waitForServer(`http://127.0.0.1:${PORT}/`, 90000);
  logLine(`server answered on port ${PORT}`);
  return `http://127.0.0.1:${PORT}/`;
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

  await win.loadURL(splashUrl("Starting SDEX Studio", "The window is up. The editor server starts behind it."));
  try {
    const url = isDev ? DEV_URL : await startBundledServer();
    await win.loadURL(url);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logLine(`the editor did not start: ${message}`);
    await win.loadURL(splashUrl("The editor did not start", `${message}. The log is at ${serverLog()}`));
  }
}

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
