const { app, BrowserWindow, globalShortcut, session } = require('electron');
const path = require('path');

function createWindow() {
  // Automatically grant camera & microphone permissions inside Regent Browser
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    const allowed = ['media', 'mediaKeySystem', 'clipboard-read', 'clipboard-sanitized-write'];
    callback(allowed.includes(permission));
  });

  session.defaultSession.setPermissionCheckHandler((webContents, permission) => {
    const allowed = ['media', 'mediaKeySystem', 'clipboard-read'];
    return allowed.includes(permission);
  });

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

  win.loadFile(path.join(__dirname, 'index.html'));
  return win;
}

app.whenReady().then(() => {
  createWindow();

  globalShortcut.register('CommandOrControl+R', () => {
    const focused = BrowserWindow.getFocusedWindow();
    if (focused) focused.webContents.reloadIgnoringCache();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
