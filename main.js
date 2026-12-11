const { app, BrowserWindow, globalShortcut } = require('electron');
const path = require('path');
const https = require('https');

const LIVE_URL = 'https://kproy0316.github.io/regent-browser/';

function checkLivePages(url, timeoutMs = 2400) {
  return new Promise((resolve) => {
    const req = https.get(url + '?ping=' + Date.now(), { timeout: timeoutMs }, (res) => {
      res.resume();
      resolve(res.statusCode >= 200 && res.statusCode < 300);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function loadBestSource(win) {
  const isOnline = await checkLivePages(LIVE_URL);
  if (isOnline) {
    await win.webContents.session.clearCache();
    win.loadURL(LIVE_URL + '?v=' + Date.now());
  } else {
    win.loadFile(path.join(__dirname, 'index.html'));
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1380,
    height: 860,
    minWidth: 980,
    minHeight: 640,
    title: 'Regent Browser',
    titleBarStyle: 'hiddenInset',
    backgroundColor: '#07192e',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webviewTag: true
    }
  });

  // Automatic offline fallback if school Wi-Fi drops mid-load
  win.webContents.on('did-fail-load', (event, errorCode, errorDesc, validatedURL, isMainFrame) => {
    if (isMainFrame && errorCode !== -3) {
      win.loadFile(path.join(__dirname, 'index.html'));
    }
  });

  loadBestSource(win);
  return win;
}

app.whenReady().then(() => {
  let mainWin = createWindow();

  app.on('browser-window-focus', () => {
    globalShortcut.register('CommandOrControl+R', () => {
      const focused = BrowserWindow.getFocusedWindow();
      if (focused) loadBestSource(focused);
    });
  });

  app.on('browser-window-blur', () => {
    globalShortcut.unregister('CommandOrControl+R');
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) mainWin = createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
