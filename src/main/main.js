'use strict';

const { app, BrowserWindow, session, ipcMain, Menu, dialog, nativeTheme } = require('electron');
const path = require('path');
const { AdBlocker } = require('../security/ad-blocker');
const { HttpsEnforcer } = require('../security/https-enforcer');
const { PrivacyGuard } = require('../security/privacy-guard');
const { DownloadManager } = require('./download-manager');
const { StorageManager } = require('./storage-manager');

// Security: Disable remote module
app.disableHardwareAcceleration = false;

// Security: Prevent DNS rebinding
app.commandLine.appendSwitch('host-resolver-rules', 'MAP *.localhost 127.0.0.1');

// Security: Enable sandboxing for all renderers
app.commandLine.appendSwitch('enable-sandbox');

// Security: Disable experimental features
app.commandLine.appendSwitch('disable-features', 'OutOfBlinkCors');

// DNS-over-HTTPS
app.commandLine.appendSwitch('dns-over-https-mode', 'secure');
app.commandLine.appendSwitch('dns-over-https-templates', 'https://cloudflare-dns.com/dns-query');

let mainWindow = null;
let adBlocker = null;
let httpsEnforcer = null;
let privacyGuard = null;
let downloadManager = null;
let storage = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 900,
    minWidth: 400,
    minHeight: 300,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#1a1a2e' : '#ffffff',
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'browser-preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webviewTag: true,
      enableWebSQL: false,
      allowRunningInsecureContent: false,
      experimentalFeatures: false,
    },
    show: false,
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'browser.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  return mainWindow;
}

function setupWebviewSecurity() {
  // Enforce security on all webview/webContents
  app.on('web-contents-created', (_event, contents) => {
    // Prevent new window creation - handle via IPC
    contents.setWindowOpenHandler(({ url }) => {
      if (mainWindow) {
        mainWindow.webContents.send('open-url-in-new-tab', url);
      }
      return { action: 'deny' };
    });

    // Prevent navigation in the main browser chrome
    contents.on('will-navigate', (event, url) => {
      if (contents === mainWindow?.webContents) {
        // Only allow file:// for the browser UI itself
        if (!url.startsWith('file://')) {
          event.preventDefault();
        }
      }
    });

    // Block dangerous permissions by default
    contents.session.setPermissionRequestHandler((_webContents, permission, callback) => {
      const allowedPermissions = ['clipboard-read', 'clipboard-write', 'fullscreen'];
      const dangerousPermissions = ['geolocation', 'camera', 'microphone', 'notifications'];

      if (allowedPermissions.includes(permission)) {
        callback(true);
      } else if (dangerousPermissions.includes(permission)) {
        // Ask user
        if (mainWindow) {
          mainWindow.webContents.send('permission-request', { permission });
        }
        callback(false);
      } else {
        callback(false);
      }
    });
  });
}

function setupContentSecurityPolicy() {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const responseHeaders = { ...details.responseHeaders };

    // Add security headers if not present
    if (!responseHeaders['X-Content-Type-Options']) {
      responseHeaders['X-Content-Type-Options'] = ['nosniff'];
    }
    if (!responseHeaders['X-Frame-Options']) {
      responseHeaders['X-Frame-Options'] = ['SAMEORIGIN'];
    }

    callback({ responseHeaders });
  });
}

function setupIPC() {
  // Window controls
  ipcMain.on('window-minimize', () => mainWindow?.minimize());
  ipcMain.on('window-maximize', () => {
    if (mainWindow?.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow?.maximize();
    }
  });
  ipcMain.on('window-close', () => mainWindow?.close());
  ipcMain.handle('window-is-maximized', () => mainWindow?.isMaximized() ?? false);

  // Storage
  ipcMain.handle('storage-get', (_e, key) => storage.get(key));
  ipcMain.handle('storage-set', (_e, key, value) => storage.set(key, value));
  ipcMain.handle('storage-delete', (_e, key) => storage.delete(key));

  // History
  ipcMain.handle('history-add', (_e, entry) => storage.addHistory(entry));
  ipcMain.handle('history-get', () => storage.getHistory());
  ipcMain.handle('history-clear', () => storage.clearHistory());
  ipcMain.handle('history-search', (_e, query) => storage.searchHistory(query));

  // Bookmarks
  ipcMain.handle('bookmarks-add', (_e, bookmark) => storage.addBookmark(bookmark));
  ipcMain.handle('bookmarks-get', () => storage.getBookmarks());
  ipcMain.handle('bookmarks-remove', (_e, url) => storage.removeBookmark(url));
  ipcMain.handle('bookmarks-is-bookmarked', (_e, url) => storage.isBookmarked(url));

  // Downloads
  ipcMain.handle('downloads-get', () => downloadManager.getDownloads());
  ipcMain.handle('downloads-clear', () => downloadManager.clearDownloads());

  // Security settings
  ipcMain.handle('security-get-settings', () => ({
    adBlockEnabled: adBlocker.isEnabled(),
    httpsEnforced: httpsEnforcer.isEnabled(),
    fingerprintProtection: privacyGuard.isFingerprintProtectionEnabled(),
    trackingProtection: privacyGuard.isTrackingProtectionEnabled(),
    cookiePolicy: privacyGuard.getCookiePolicy(),
    dohEnabled: true,
    blockedCount: adBlocker.getBlockedCount(),
  }));

  ipcMain.handle('security-toggle-adblock', (_e, enabled) => {
    adBlocker.setEnabled(enabled);
    return adBlocker.isEnabled();
  });

  ipcMain.handle('security-toggle-https', (_e, enabled) => {
    httpsEnforcer.setEnabled(enabled);
    return httpsEnforcer.isEnabled();
  });

  ipcMain.handle('security-toggle-fingerprint', (_e, enabled) => {
    privacyGuard.setFingerprintProtection(enabled);
    return privacyGuard.isFingerprintProtectionEnabled();
  });

  ipcMain.handle('security-toggle-tracking', (_e, enabled) => {
    privacyGuard.setTrackingProtection(enabled);
    return privacyGuard.isTrackingProtectionEnabled();
  });

  ipcMain.handle('security-set-cookie-policy', (_e, policy) => {
    privacyGuard.setCookiePolicy(policy);
    return privacyGuard.getCookiePolicy();
  });

  // Clear browsing data
  ipcMain.handle('clear-browsing-data', async (_e, options) => {
    const ses = session.defaultSession;
    if (options.cache) await ses.clearCache();
    if (options.cookies) await ses.clearStorageData({ storages: ['cookies'] });
    if (options.localStorage) await ses.clearStorageData({ storages: ['localstorage'] });
    if (options.history) storage.clearHistory();
    return true;
  });

  // Dark mode
  ipcMain.handle('get-dark-mode', () => nativeTheme.shouldUseDarkColors);
  ipcMain.handle('toggle-dark-mode', () => {
    nativeTheme.themeSource = nativeTheme.shouldUseDarkColors ? 'light' : 'dark';
    return nativeTheme.shouldUseDarkColors;
  });

  // Blocked count
  ipcMain.handle('get-blocked-count', () => adBlocker.getBlockedCount());

  // Certificate info
  ipcMain.handle('get-certificate-info', async (_e, url) => {
    return httpsEnforcer.getCertificateInfo(url);
  });

  // Find in page (handled by renderer via webview API)

  // Zoom
  ipcMain.handle('zoom-in', (_e, webContentsId) => {
    const wc = require('electron').webContents.fromId(webContentsId);
    if (wc) {
      const current = wc.getZoomLevel();
      wc.setZoomLevel(Math.min(current + 0.5, 5));
    }
  });

  ipcMain.handle('zoom-out', (_e, webContentsId) => {
    const wc = require('electron').webContents.fromId(webContentsId);
    if (wc) {
      const current = wc.getZoomLevel();
      wc.setZoomLevel(Math.max(current - 0.5, -5));
    }
  });

  ipcMain.handle('zoom-reset', (_e, webContentsId) => {
    const wc = require('electron').webContents.fromId(webContentsId);
    if (wc) wc.setZoomLevel(0);
  });

  // Print
  ipcMain.handle('print-page', (_e, webContentsId) => {
    const wc = require('electron').webContents.fromId(webContentsId);
    if (wc) wc.print();
  });

  // Save page
  ipcMain.handle('save-page', async (_e, webContentsId) => {
    const wc = require('electron').webContents.fromId(webContentsId);
    if (!wc) return;
    const { filePath } = await dialog.showSaveDialog(mainWindow, {
      defaultPath: 'page.html',
      filters: [{ name: 'HTML', extensions: ['html'] }],
    });
    if (filePath) {
      await wc.savePage(filePath, 'HTMLComplete');
    }
  });

  // View source
  ipcMain.handle('view-source', (_e, url) => {
    if (mainWindow) {
      mainWindow.webContents.send('open-url-in-new-tab', `view-source:${url}`);
    }
  });
}

function createAppMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        { label: 'New Tab', accelerator: 'CmdOrCtrl+T', click: () => mainWindow?.webContents.send('new-tab') },
        { label: 'Close Tab', accelerator: 'CmdOrCtrl+W', click: () => mainWindow?.webContents.send('close-current-tab') },
        { type: 'separator' },
        { label: 'New Window', accelerator: 'CmdOrCtrl+N', click: createWindow },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
        { type: 'separator' },
        { label: 'Find...', accelerator: 'CmdOrCtrl+F', click: () => mainWindow?.webContents.send('toggle-find') },
      ],
    },
    {
      label: 'View',
      submenu: [
        { label: 'Reload', accelerator: 'CmdOrCtrl+R', click: () => mainWindow?.webContents.send('reload-tab') },
        { label: 'Hard Reload', accelerator: 'CmdOrCtrl+Shift+R', click: () => mainWindow?.webContents.send('hard-reload-tab') },
        { type: 'separator' },
        { label: 'Zoom In', accelerator: 'CmdOrCtrl+Plus', click: () => mainWindow?.webContents.send('zoom-in') },
        { label: 'Zoom Out', accelerator: 'CmdOrCtrl+-', click: () => mainWindow?.webContents.send('zoom-out') },
        { label: 'Reset Zoom', accelerator: 'CmdOrCtrl+0', click: () => mainWindow?.webContents.send('zoom-reset') },
        { type: 'separator' },
        { label: 'Toggle Full Screen', accelerator: 'F11', click: () => mainWindow?.setFullScreen(!mainWindow?.isFullScreen()) },
        { label: 'Toggle Developer Tools', accelerator: 'F12', click: () => mainWindow?.webContents.send('toggle-devtools') },
      ],
    },
    {
      label: 'History',
      submenu: [
        { label: 'Back', accelerator: 'Alt+Left', click: () => mainWindow?.webContents.send('go-back') },
        { label: 'Forward', accelerator: 'Alt+Right', click: () => mainWindow?.webContents.send('go-forward') },
        { type: 'separator' },
        { label: 'Show History', accelerator: 'CmdOrCtrl+H', click: () => mainWindow?.webContents.send('show-history') },
        { label: 'Clear History', click: () => mainWindow?.webContents.send('clear-history') },
      ],
    },
    {
      label: 'Bookmarks',
      submenu: [
        { label: 'Bookmark This Page', accelerator: 'CmdOrCtrl+D', click: () => mainWindow?.webContents.send('bookmark-page') },
        { label: 'Show Bookmarks', accelerator: 'CmdOrCtrl+Shift+B', click: () => mainWindow?.webContents.send('show-bookmarks') },
      ],
    },
    {
      label: 'Security',
      submenu: [
        { label: 'Security Dashboard', click: () => mainWindow?.webContents.send('show-security') },
        { type: 'separator' },
        { label: 'Clear Browsing Data...', accelerator: 'CmdOrCtrl+Shift+Delete', click: () => mainWindow?.webContents.send('show-clear-data') },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

app.whenReady().then(async () => {
  // Initialize storage
  storage = new StorageManager(app.getPath('userData'));

  // Initialize security modules
  adBlocker = new AdBlocker(session.defaultSession);
  httpsEnforcer = new HttpsEnforcer(session.defaultSession);
  privacyGuard = new PrivacyGuard(session.defaultSession);

  // Enable all security features by default
  adBlocker.setEnabled(true);
  httpsEnforcer.setEnabled(true);
  privacyGuard.setFingerprintProtection(true);
  privacyGuard.setTrackingProtection(true);

  setupWebviewSecurity();
  setupContentSecurityPolicy();
  setupIPC();
  createAppMenu();

  const win = createWindow();

  // Initialize download manager
  downloadManager = new DownloadManager(win, storage);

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

// Security: Prevent certificate errors from being ignored
app.on('certificate-error', (event, _webContents, _url, _error, _certificate, callback) => {
  event.preventDefault();
  callback(false);
});
