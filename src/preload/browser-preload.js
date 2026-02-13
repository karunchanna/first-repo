'use strict';

const { contextBridge, ipcRenderer } = require('electron');

// Expose a secure API to the renderer process
contextBridge.exposeInMainWorld('secureBrowser', {
  // Window controls
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close: () => ipcRenderer.send('window-close'),
  isMaximized: () => ipcRenderer.invoke('window-is-maximized'),

  // Storage
  storageGet: (key) => ipcRenderer.invoke('storage-get', key),
  storageSet: (key, value) => ipcRenderer.invoke('storage-set', key, value),
  storageDelete: (key) => ipcRenderer.invoke('storage-delete', key),

  // History
  historyAdd: (entry) => ipcRenderer.invoke('history-add', entry),
  historyGet: () => ipcRenderer.invoke('history-get'),
  historyClear: () => ipcRenderer.invoke('history-clear'),
  historySearch: (query) => ipcRenderer.invoke('history-search', query),

  // Bookmarks
  bookmarksAdd: (bookmark) => ipcRenderer.invoke('bookmarks-add', bookmark),
  bookmarksGet: () => ipcRenderer.invoke('bookmarks-get'),
  bookmarksRemove: (url) => ipcRenderer.invoke('bookmarks-remove', url),
  bookmarksIsBookmarked: (url) => ipcRenderer.invoke('bookmarks-is-bookmarked', url),

  // Downloads
  downloadsGet: () => ipcRenderer.invoke('downloads-get'),
  downloadsClear: () => ipcRenderer.invoke('downloads-clear'),

  // Security
  getSecuritySettings: () => ipcRenderer.invoke('security-get-settings'),
  toggleAdBlock: (enabled) => ipcRenderer.invoke('security-toggle-adblock', enabled),
  toggleHttps: (enabled) => ipcRenderer.invoke('security-toggle-https', enabled),
  toggleFingerprint: (enabled) => ipcRenderer.invoke('security-toggle-fingerprint', enabled),
  toggleTracking: (enabled) => ipcRenderer.invoke('security-toggle-tracking', enabled),
  setCookiePolicy: (policy) => ipcRenderer.invoke('security-set-cookie-policy', policy),
  clearBrowsingData: (options) => ipcRenderer.invoke('clear-browsing-data', options),
  getBlockedCount: () => ipcRenderer.invoke('get-blocked-count'),
  getCertificateInfo: (url) => ipcRenderer.invoke('get-certificate-info', url),

  // Dark mode
  getDarkMode: () => ipcRenderer.invoke('get-dark-mode'),
  toggleDarkMode: () => ipcRenderer.invoke('toggle-dark-mode'),

  // Zoom
  zoomIn: (webContentsId) => ipcRenderer.invoke('zoom-in', webContentsId),
  zoomOut: (webContentsId) => ipcRenderer.invoke('zoom-out', webContentsId),
  zoomReset: (webContentsId) => ipcRenderer.invoke('zoom-reset', webContentsId),

  // Print / Save
  printPage: (webContentsId) => ipcRenderer.invoke('print-page', webContentsId),
  savePage: (webContentsId) => ipcRenderer.invoke('save-page', webContentsId),
  viewSource: (url) => ipcRenderer.invoke('view-source', url),

  // Events from main process
  on: (channel, callback) => {
    const validChannels = [
      'new-tab',
      'close-current-tab',
      'toggle-find',
      'reload-tab',
      'hard-reload-tab',
      'zoom-in',
      'zoom-out',
      'zoom-reset',
      'toggle-devtools',
      'go-back',
      'go-forward',
      'show-history',
      'clear-history',
      'bookmark-page',
      'show-bookmarks',
      'show-security',
      'show-clear-data',
      'open-url-in-new-tab',
      'download-started',
      'download-updated',
      'download-completed',
      'permission-request',
    ];
    if (validChannels.includes(channel)) {
      ipcRenderer.on(channel, (_event, ...args) => callback(...args));
    }
  },

  removeAllListeners: (channel) => {
    ipcRenderer.removeAllListeners(channel);
  },
});
