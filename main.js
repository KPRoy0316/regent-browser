const { app, BaseWindow, WebContentsView, ipcMain, session, nativeImage } = require('electron');
const path = require('path');

let mainWindow = null;
let uiView = null;
const webTabs = new Map(); // tabId -> { view: WebContentsView, title: string, url: string }
let activeWebTabId = null;
let tabCounter = 0;

// Layout constants matching your Regent Browser UI chrome
const SIDEBAR_WIDTH = 220;
const TOP_CHROME_HEIGHT = 76; // Top tab strip + URL omnibox bar

function getWebViewportBounds() {
  if (!mainWindow) return { x: SIDEBAR_WIDTH, y: TOP_CHROME_HEIGHT, width: 800, height: 600 };
  const [winWidth, winHeight] = mainWindow.getContentSize();
  return {
    x: SIDEBAR_WIDTH,
    y: TOP_CHROME_HEIGHT,
    width: Math.max(200, winWidth - SIDEBAR_WIDTH),
    height: Math.max(200, winHeight - TOP_CHROME_HEIGHT)
  };
}

function layoutViews() {
  if (!mainWindow || !uiView) return;
  const [winWidth, winHeight] = mainWindow.getContentSize();
  // Regent UI shell fills the entire window
  uiView.setBounds({ x: 0, y: 0, width: winWidth, height: winHeight });

  // Active external web tab sits cleanly inside the viewport area
  if (activeWebTabId && webTabs.has(activeWebTabId)) {
    const activeEntry = webTabs.get(activeWebTabId);
    activeEntry.view.setBounds(getWebViewportBounds());
  }
}

function createWindow() {
  // Custom Regent Crown App Icon
  const crownSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 200 135"><rect width="200" height="135" rx="28" fill="#071e36"/><path d="M54 96 L100 14 L146 96" fill="none" stroke="#25A5F7" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="M46 96 L20 28 L100 94 L180 28 L154 96" fill="none" stroke="#25A5F7" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><line x1="44" y1="114" x2="156" y2="114" stroke="#25A5F7" stroke-width="14" stroke-linecap="round"/></svg>`;
  const appIcon = nativeImage.createFromDataURL('data:image/svg+xml;base64,' + Buffer.from(crownSvg).toString('base64'));
  if (process.platform === 'darwin' && app.dock) app.dock.setIcon(appIcon);

  mainWindow = new BaseWindow({
    width: 1380,
    height: 860,
    minWidth: 980,
    minHeight: 640,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    backgroundColor: '#041121'
  });

  // Primary Regent Browser UI Shell
  uiView = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.contentView.addChildView(uiView);
  uiView.webContents.loadFile('index.html');

  // Grant webcam/clipboard permissions for Employee Check-In badge
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(['media', 'clipboard-read', 'clipboard-sanitized-write'].includes(permission));
  });

  mainWindow.on('resize', layoutViews);
  layoutViews();
}

function normalizeUrl(raw) {
  const v = (raw || '').trim();
  if (!v) return 'https://www.google.com';
  if (/^https?:\/\//i.test(v)) return v;
  if (v.includes('.') && !v.includes(' ')) return 'https://' + v;
  return 'https://www.google.com/search?q=' + encodeURIComponent(v);
}

// === IPC HANDLERS: REAL MULTI-TAB ENGINE ===

ipcMain.handle('tabs:create', (_event, rawUrl) => {
  if (!mainWindow) return null;
  tabCounter++;
  const tabId = `web-tab-${tabCounter}`;
  const targetUrl = normalizeUrl(rawUrl);

  const view = new WebContentsView({
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  const entry = { view, title: 'Loading...', url: targetUrl };
  webTabs.set(tabId, entry);

  // Hide previously active web view and show the new one
  if (activeWebTabId && webTabs.has(activeWebTabId)) {
    mainWindow.contentView.removeChildView(webTabs.get(activeWebTabId).view);
  }
  activeWebTabId = tabId;
  mainWindow.contentView.addChildView(view);
  view.setBounds(getWebViewportBounds());

  const notifyUi = () => {
    if (uiView && !uiView.webContents.isDestroyed()) {
      uiView.webContents.send('tabs:updated', {
        tabId,
        title: entry.title,
        url: entry.url
      });
    }
  };

  view.webContents.on('page-title-updated', (_e, title) => {
    entry.title = title || entry.url;
    notifyUi();
  });

  view.webContents.on('did-navigate', (_e, url) => {
    entry.url = url;
    notifyUi();
  });

  view.webContents.on('did-navigate-in-page', (_e, url) => {
    entry.url = url;
    notifyUi();
  });

  // Intercept target="_blank" links so they open as new Regent web tabs
  view.webContents.setWindowOpenHandler(({ url }) => {
    uiView.webContents.send('tabs:updated', { openNewUrl: url });
    return { action: 'deny' };
  });

  view.webContents.loadURL(targetUrl);
  return { tabId, title: entry.title, url: entry.url };
});

ipcMain.handle('tabs:switch', (_event, tabId) => {
  if (!mainWindow || !webTabs.has(tabId)) return false;
  if (activeWebTabId && webTabs.has(activeWebTabId) && activeWebTabId !== tabId) {
    mainWindow.contentView.removeChildView(webTabs.get(activeWebTabId).view);
  }
  activeWebTabId = tabId;
  const target = webTabs.get(tabId);
  mainWindow.contentView.addChildView(target.view);
  target.view.setBounds(getWebViewportBounds());
  return { tabId, title: target.title, url: target.url };
});

// Called when switching back to internal Regent tabs (Hub, Chat, Zen Canvas, Sheets, Docs) or opening modals
ipcMain.handle('tabs:hide-all', () => {
  if (!mainWindow) return;
  if (activeWebTabId && webTabs.has(activeWebTabId)) {
    mainWindow.contentView.removeChildView(webTabs.get(activeWebTabId).view);
  }
  activeWebTabId = null;
});

ipcMain.handle('tabs:close', (_event, tabId) => {
  if (!webTabs.has(tabId)) return;
  const entry = webTabs.get(tabId);
  if (activeWebTabId === tabId && mainWindow) {
    mainWindow.contentView.removeChildView(entry.view);
    activeWebTabId = null;
  }
  entry.view.webContents.close();
  webTabs.delete(tabId);
});

ipcMain.handle('tabs:navigate', (_event, tabId, rawUrl) => {
  const entry = webTabs.get(tabId);
  if (!entry) return;
  const url = normalizeUrl(rawUrl);
  entry.url = url;
  entry.view.webContents.loadURL(url);
  return url;
});

ipcMain.handle('tabs:back', (_event, tabId) => {
  const entry = webTabs.get(tabId);
  if (entry && entry.view.webContents.navigationHistory.canGoBack()) {
    entry.view.webContents.navigationHistory.goBack();
  }
});

ipcMain.handle('tabs:forward', (_event, tabId) => {
  const entry = webTabs.get(tabId);
  if (entry && entry.view.webContents.navigationHistory.canGoForward()) {
    entry.view.webContents.navigationHistory.goForward();
  }
});

ipcMain.handle('tabs:reload', (_event, tabId) => {
  const entry = webTabs.get(tabId);
  if (entry) entry.view.webContents.reload();
});

// === IPC HANDLER: CROSS-TAB AI VISION ===
ipcMain.handle('ai:get-all-tabs-context', async () => {
  const contexts = [];
  for (const [tabId, entry] of webTabs.entries()) {
    try {
      const pageText = await entry.view.webContents.executeJavaScript(
        'document.body ? document.body.innerText.slice(0, 6000) : ""'
      );
      contexts.push({
        tabId,
        title: entry.title,
        url: entry.url,
        content: pageText.replace(/\s+/g, ' ').trim()
      });
    } catch (err) {
      contexts.push({ tabId, title: entry.title, url: entry.url, content: '' });
    }
  }
  return contexts;
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
