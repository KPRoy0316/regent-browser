const { app, BrowserWindow, globalShortcut, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

function ensureIcon() {
  const iconPath = path.join(__dirname, 'icon.png');
  if (fs.existsSync(iconPath)) return iconPath;

  const crownSVG = `
<svg width="200" height="135" viewBox="0 0 200 135" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="200" height="135" fill="#07192e"/>
  <path d="M54 96 L100 14 L146 96" stroke="#25A5F7" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M46 96 L20 28 L100 94 L180 28 L154 96" stroke="#25A5F7" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
  <line x1="44" y1="114" x2="156" y2="114" stroke="#25A5F7" stroke-width="18" stroke-linecap="round"/>
</svg>`;

  const buffer = Buffer.from(crownSVG);
  const img = nativeImage.createFromBuffer(buffer);
  fs.writeFileSync(iconPath, img.toPNG());
  return iconPath;
}

function createWindow() {
  const iconPath = ensureIcon();
  const win = new BrowserWindow({
    width: 1380,
    height: 860,
    minWidth: 980,
    minHeight: 640,
    title: 'Regent Browser',
    titleBarStyle: 'hiddenInset',
    backgroundColor: '#07192e',
    icon: iconPath, // Sets the icon
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webviewTag: true
    }
  });

  // FORCED OFFLINE LOCAL LOAD ONLY
  win.loadFile(path.join(__dirname, 'index.html'));

  return win;
}

app.whenReady().then(() => {
  createWindow();

  // Use default reload for offline
  globalShortcut.register('CommandOrControl+R', () => {
    BrowserWindow.getFocusedWindow().webContents.reloadIgnoringCache();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
