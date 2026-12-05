// The only bridge between the editor and the machine. Everything the page can reach is listed
// here by name; there is no general-purpose ipcRenderer in the page.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("forgeDesktop", {
  // Called as forgeDesktop.window("minimize" | "maximize" | "close").
  window: (action) => ipcRenderer.invoke("forge:window", action),
  store: {
    load: () => ipcRenderer.invoke("forge:store:load"),
    save: (payload) => ipcRenderer.invoke("forge:store:save", payload),
    clear: () => ipcRenderer.invoke("forge:store:clear"),
    path: () => ipcRenderer.invoke("forge:store:path"),
  },
});
