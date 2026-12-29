// The only bridge between the editor and the machine. Everything the page can reach is listed
// here by name; there is no general-purpose ipcRenderer in the page.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("forgeDesktop", {
  // Called as forgeDesktop.window("minimize" | "maximize" | "close").
  window: (action) => ipcRenderer.invoke("forge:window", action),
  // Called as forgeDesktop.recover("retry" | "copyLog" | "openLog") from the startup failure screen.
  recover: (action) => ipcRenderer.invoke("forge:recover", action),
  // Opens the operating system's directory picker and returns the selected folder path.
  chooseProjectFolder: () => ipcRenderer.invoke("forge:project:choose-folder"),
  // A JPEG data URL of the window, for the agent's vision. Called as forgeDesktop.capture({ maxWidth }).
  capture: (options) => ipcRenderer.invoke("forge:capture", options),
  // Direct provider mode. The key stays in the main process: the page can save one and ask for a turn,
  // and can never read it back.
  agent: {
    keyStatus: () => ipcRenderer.invoke("forge:agent:key-status"),
    saveKey: (payload) => ipcRenderer.invoke("forge:agent:key-save", payload),
    clearKey: () => ipcRenderer.invoke("forge:agent:key-clear"),
    stream: (payload) => ipcRenderer.invoke("forge:agent:stream", payload),
    cancel: (id) => ipcRenderer.invoke("forge:agent:cancel", id),
    onStream: (handler) => {
      const listener = (_event, payload) => handler(payload);
      ipcRenderer.on("forge:agent:stream", listener);
      return () => ipcRenderer.removeListener("forge:agent:stream", listener);
    },
  },
  // A linked folder: pick one, read its sources, write one file back. No filesystem handle crosses.
  folder: {
    pick: () => ipcRenderer.invoke("forge:folder:pick"),
    read: (root) => ipcRenderer.invoke("forge:folder:read", root),
    write: (payload) => ipcRenderer.invoke("forge:folder:write", payload),
    // A change made outside the app, reported as "something changed" and not as what it was.
    watch: (root) => ipcRenderer.invoke("forge:folder:watch", root),
    unwatch: () => ipcRenderer.invoke("forge:folder:unwatch"),
    onChanged: (listener) => {
      const handler = (_event, change) => listener(change);
      ipcRenderer.on("forge:folder:changed", handler);
      return () => ipcRenderer.removeListener("forge:folder:changed", handler);
    },
  },
  store: {
    load: () => ipcRenderer.invoke("forge:store:load"),
    save: (payload) => ipcRenderer.invoke("forge:store:save", payload),
    clear: () => ipcRenderer.invoke("forge:store:clear"),
    path: () => ipcRenderer.invoke("forge:store:path"),
  },
});
