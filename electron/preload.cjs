const { contextBridge, ipcRenderer } = require('electron');

/**
 * Secure Preload Bridge for Ultron Desktop
 * Exposes desktop capture APIs to renderer without granting direct Node.js access.
 */
contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  getDesktopSources: async (options) => {
    try {
      return await ipcRenderer.invoke('electron:get-desktop-sources', options);
    } catch (err) {
      console.error('[Vision] Preload getDesktopSources IPC error:', err);
      throw err;
    }
  },
  selectDesktopSource: async (sourceId) => {
    try {
      return await ipcRenderer.invoke('electron:select-desktop-source', sourceId);
    } catch (err) {
      console.error('[Vision] Preload selectDesktopSource IPC error:', err);
      throw err;
    }
  },
  onSourceSelected: (callback) => {
    const handler = (_event, sourceId) => callback(sourceId);
    ipcRenderer.on('electron:on-source-selected', handler);
    return () => {
      ipcRenderer.removeListener('electron:on-source-selected', handler);
    };
  },
});
