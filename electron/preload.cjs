// The only bridge between the editor and the machine. Everything the page can reach is listed
// here by name; there is no general-purpose ipcRenderer in the page.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("forgeDesktop", {
  window: {
    minimize: () => ipcRenderer.invoke("forge:window", "minimize"),
    maximize: () => ipcRenderer.invoke("forge:window", "maximize"),
    close: () => ipcRenderer.invoke("forge:window", "close"),
  },
  store: {
    load: () => ipcRenderer.invoke("forge:store:load"),
    save: (payload) => ipcRenderer.invoke("forge:store:save", payload),
    clear: () => ipcRenderer.invoke("forge:store:clear"),
    path: () => ipcRenderer.invoke("forge:store:path"),
  },
});
