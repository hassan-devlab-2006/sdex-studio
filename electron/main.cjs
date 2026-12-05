// SDEX Studio desktop shell.
// The editor is the same Next app; this process gives it a window, a real project file on disk
// and the native window controls the title bar already draws. It never touches the document:
// it stores what the editor hands it and reads it back byte for byte.
const { app, BrowserWindow, ipcMain, shell } = require("electron");
const path = require("node:path");
const fs = require("node:fs/promises");
const http = require("node:http");
const { spawn } = require("node:child_process");

const isDev = !app.isPackaged;
const DEV_URL = process.env.FORGE_DEV_URL || "http://localhost:3000";
const PORT = Number(process.env.FORGE_PORT || 4317);

let win = null;
let server = null;

const storeFile = () => path.join(app.getPath("userData"), "projects.json");

async function readStore() {
  try {
    const raw = await fs.readFile(storeFile(), "utf8");
    const parsed = JSON.parse(raw);
    return { projects: Array.isArray(parsed?.projects) ? parsed.projects : [], ui: parsed?.ui ?? null };
  } catch {
    return { projects: [], ui: null };
  }
}

// Write to a temp file and rename: a crash mid-write leaves the previous good file, never half of one.
async function writeStore(payload) {
  const target = storeFile();
  const tmp = `${target}.${process.pid}.tmp`;
  const body = JSON.stringify({ projects: payload.projects ?? [], ui: payload.ui ?? null });
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(tmp, body, "utf8");
  await fs.rename(tmp, target);
  const back = await fs.readFile(target, "utf8");
  if (back !== body) throw new Error("the file did not read back after writing");
  return { ok: true, bytes: Buffer.byteLength(body) };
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
  server = spawn(process.execPath, [entry], {
    env: { ...process.env, PORT: String(PORT), HOSTNAME: "127.0.0.1", ELECTRON_RUN_AS_NODE: "1", NODE_ENV: "production" },
    stdio: "ignore",
  });
  await waitForServer(`http://127.0.0.1:${PORT}/`);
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

  const url = isDev ? DEV_URL : await startBundledServer();
  await win.loadURL(url);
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
ipcMain.handle("forge:store:save", async (_event, payload) => {
  try {
    return await writeStore(payload ?? {});
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "the project file could not be written" };
  }
});
ipcMain.handle("forge:store:clear", async () => {
  try {
    await fs.rm(storeFile(), { force: true });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "the project file could not be removed" };
  }
});
ipcMain.handle("forge:store:path", () => storeFile());

app.whenReady().then(createWindow);
app.on("window-all-closed", () => {
  if (server) server.kill();
  if (process.platform !== "darwin") app.quit();
});
app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) void createWindow();
});
