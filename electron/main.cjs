const { app, BrowserWindow, ipcMain, desktopCapturer, session } = require('electron');
const path = require('path');

let mainWindow = null;
let pendingSelectedSourceId = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 900,
    minWidth: 960,
    minHeight: 680,
    title: 'Ultron - AI Desktop Companion',
    backgroundColor: '#0c0b14',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  // Enable display media request handler for getDisplayMedia support in Electron
  if (session.defaultSession && session.defaultSession.setDisplayMediaRequestHandler) {
    session.defaultSession.setDisplayMediaRequestHandler(async (request, callback) => {
      try {
        const sources = await desktopCapturer.getSources({
          types: ['screen', 'window'],
          thumbnailSize: { width: 320, height: 180 },
        });

        let chosenSource = null;
        if (pendingSelectedSourceId) {
          chosenSource = sources.find((s) => s.id === pendingSelectedSourceId);
        }

        if (!chosenSource && sources.length > 0) {
          chosenSource = sources[0];
        }

        if (chosenSource) {
          console.log(`[Vision] Electron setDisplayMediaRequestHandler resolved with source: ${chosenSource.name} (${chosenSource.id})`);
          callback({ video: chosenSource });
        } else {
          console.warn('[Vision] Electron setDisplayMediaRequestHandler: No desktop sources available');
          callback({});
        }
      } catch (err) {
        console.error('[Vision] Electron setDisplayMediaRequestHandler failed:', err);
        callback({});
      }
    });
  }

  const startUrl = process.env.ELECTRON_START_URL || 'http://localhost:3000';
  const window = mainWindow;
  window.webContents.on('dom-ready', () => {
    console.log(`[Electron] Document ready at ${window.webContents.getURL()}`);
  });
  window.webContents.on('render-process-gone', (_event, details) => {
    console.error(`[Electron] Renderer exited (${details.reason}, code ${details.exitCode})`);
  });

  // Load URL with automatic retry if server is still starting
  const loadApp = (retries = 10) => {
    if (window.isDestroyed()) return;
    window.loadURL(startUrl).then(() => {
      console.log(`[Electron] Loaded ${startUrl}`);
    }).catch((err) => {
      if (window.isDestroyed()) return;
      if (retries > 0) {
        console.log(`[Electron] Retrying ${startUrl} after ${err.message} (${retries} retries left)`);
        setTimeout(() => loadApp(retries - 1), 1000);
      } else {
        console.error(`[Electron] Could not connect to ${startUrl}:`, err);
      }
    });
  };

  loadApp();

  mainWindow.on('closed', () => {
    mainWindow = null;
    pendingSelectedSourceId = null;
  });
}

// IPC: Get all available screens and windows with visual thumbnails
ipcMain.handle('electron:get-desktop-sources', async (_event, opts = {}) => {
  try {
    const types = opts.types || ['screen', 'window'];
    const thumbnailSize = opts.thumbnailSize || { width: 320, height: 180 };
    const fetchWindowIcons = opts.fetchWindowIcons !== false;

    console.log(`[Vision] Fetching desktop sources (types: ${types.join(', ')})`);

    const sources = await desktopCapturer.getSources({
      types,
      thumbnailSize,
      fetchWindowIcons,
    });

    const serializedSources = sources.map((source) => {
      let thumbnailDataUrl = '';
      try {
        thumbnailDataUrl = source.thumbnail ? source.thumbnail.toDataURL() : '';
      } catch {
        thumbnailDataUrl = '';
      }

      let appIconDataUrl = null;
      try {
        if (source.appIcon && typeof source.appIcon.toDataURL === 'function') {
          appIconDataUrl = source.appIcon.toDataURL();
        }
      } catch {
        appIconDataUrl = null;
      }

      return {
        id: source.id,
        name: source.name || 'Untitled Source',
        display_id: source.display_id || '',
        thumbnail: thumbnailDataUrl,
        appIcon: appIconDataUrl,
        isScreen: source.id.startsWith('screen:'),
      };
    });

    console.log(`[Vision] Found ${serializedSources.length} desktop sources (${serializedSources.filter(s => s.isScreen).length} screens, ${serializedSources.filter(s => !s.isScreen).length} windows)`);
    return serializedSources;
  } catch (err) {
    console.error('[Vision] Error in electron:get-desktop-sources IPC:', err);
    throw err;
  }
});

// IPC: Set active pending source for getDisplayMedia / capture
ipcMain.handle('electron:select-desktop-source', async (_event, sourceId) => {
  console.log(`[Vision] Pre-selected desktop source ID: ${sourceId}`);
  pendingSelectedSourceId = sourceId;
  return true;
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
