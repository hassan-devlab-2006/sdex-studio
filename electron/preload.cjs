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
  store: {
    load: () => ipcRenderer.invoke("forge:store:load"),
    save: (payload) => ipcRenderer.invoke("forge:store:save", payload),
    clear: () => ipcRenderer.invoke("forge:store:clear"),
    path: () => ipcRenderer.invoke("forge:store:path"),
  },
});
