const { app, BrowserWindow, globalShortcut, session, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

function ensureIcon() {
  const iconPath = path.join(__dirname, 'icon.png');
  if (fs.existsSync(iconPath)) return iconPath;

  const crownSVG = `
<svg width="256" height="256" viewBox="0 0 200 135" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="200" height="135" rx="28" fill="#07192e"/>
  <path d="M54 96 L100 14 L146 96" stroke="#25A5F7" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M46 96 L20 28 L100 94 L180 28 L154 96" stroke="#25A5F7" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
  <line x1="44" y1="114" x2="156" y2="114" stroke="#25A5F7" stroke-width="17" stroke-linecap="round"/>
</svg>`;

  const img = nativeImage.createFromBuffer(Buffer.from(crownSVG));
  fs.writeFileSync(iconPath, img.toPNG());
  return iconPath;
}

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

  const iconPath = ensureIcon();

  const win = new BrowserWindow({
    width: 1380,
    height: 860,
    minWidth: 980,
    minHeight: 640,
    title: 'Regent Browser',
    titleBarStyle: 'hiddenInset',
    backgroundColor: '#07192e',
    icon: iconPath,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webviewTag: true
    }
  });

  if (process.platform === 'darwin' && app.dock) {
    app.dock.setIcon(iconPath);
  }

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
