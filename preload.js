const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('regentEngine', {
  // Multi-Tab WebContentsView Management
  createWebTab: (url) => ipcRenderer.invoke('tabs:create', url),
  switchWebTab: (tabId) => ipcRenderer.invoke('tabs:switch', tabId),
  hideAllWebTabs: () => ipcRenderer.invoke('tabs:hide-all'),
  closeWebTab: (tabId) => ipcRenderer.invoke('tabs:close', tabId),
  navigateWebTab: (tabId, url) => ipcRenderer.invoke('tabs:navigate', tabId, url),
  goBack: (tabId) => ipcRenderer.invoke('tabs:back', tabId),
  goForward: (tabId) => ipcRenderer.invoke('tabs:forward', tabId),
  reloadTab: (tabId) => ipcRenderer.invoke('tabs:reload', tabId),

  // Cross-Tab AI Vision (Extracts text from open Chromium tabs)
  getAllTabsContext: () => ipcRenderer.invoke('ai:get-all-tabs-context'),

  // Listen for URL/Title updates from native Chromium tabs
  onTabUpdated: (callback) => {
    ipcRenderer.on('tabs:updated', (_event, data) => callback(data));
  }
});
