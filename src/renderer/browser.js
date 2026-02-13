'use strict';

// ==================== State ====================
const state = {
  tabs: [],
  activeTabId: null,
  nextTabId: 1,
  findActive: false,
  menuOpen: false,
  darkMode: false,
};

// ==================== DOM References ====================
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const dom = {
  tabsContainer: $('#tabs-container'),
  webviewContainer: $('#webview-container'),
  urlInput: $('#url-input'),
  btnBack: $('#btn-back'),
  btnForward: $('#btn-forward'),
  btnReload: $('#btn-reload'),
  btnHome: $('#btn-home'),
  btnNewTab: $('#btn-new-tab'),
  btnBookmark: $('#btn-bookmark'),
  btnShield: $('#btn-shield'),
  btnDownloads: $('#btn-downloads'),
  btnMenu: $('#btn-menu'),
  blockedBadge: $('#blocked-badge'),
  securityIndicator: $('#security-indicator'),
  bookmarkIconPath: $('#bookmark-icon-path'),
  findBar: $('#find-bar'),
  findInput: $('#find-input'),
  findResults: $('#find-results'),
  findPrev: $('#find-prev'),
  findNext: $('#find-next'),
  findClose: $('#find-close'),
  panelOverlay: $('#panel-overlay'),
  panel: $('#panel'),
  panelTitle: $('#panel-title'),
  panelSearchContainer: $('#panel-search-container'),
  panelSearch: $('#panel-search'),
  panelContent: $('#panel-content'),
  panelClose: $('#panel-close'),
  dropdownMenu: $('#dropdown-menu'),
  statusText: $('#status-text'),
  statusBlockedCount: $('#status-blocked-count'),
  btnMinimize: $('#btn-minimize'),
  btnMaximize: $('#btn-maximize'),
  btnClose: $('#btn-close'),
};

// ==================== Utility ====================
function generateId() {
  return `tab-${state.nextTabId++}`;
}

function formatUrl(input) {
  input = input.trim();
  if (!input) return null;

  // Check if it's a search query or URL
  if (input.startsWith('http://') || input.startsWith('https://') || input.startsWith('file://')) {
    return input;
  }

  // Check for view-source:
  if (input.startsWith('view-source:')) {
    return input;
  }

  // Check if it looks like a domain
  if (/^[\w-]+(\.[\w-]+)+/.test(input) || input === 'localhost' || input.startsWith('localhost:')) {
    return `https://${input}`;
  }

  // Treat as search query
  return `https://duckduckgo.com/?q=${encodeURIComponent(input)}`;
}

function formatTime(timestamp) {
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now - date;

  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`;
  return date.toLocaleDateString();
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function getFirstLetter(title) {
  return (title || '?').charAt(0).toUpperCase();
}

// ==================== Tab Management ====================
function createTab(url = null, activate = true) {
  const tabId = generateId();
  const isNewTab = !url;

  const tab = {
    id: tabId,
    url: url || '',
    title: 'New Tab',
    favicon: null,
    loading: false,
    canGoBack: false,
    canGoForward: false,
    isNewTab,
    webview: null,
    ntpElement: null,
  };

  state.tabs.push(tab);

  // Create tab element
  const tabEl = document.createElement('div');
  tabEl.className = 'tab';
  tabEl.dataset.tabId = tabId;
  tabEl.innerHTML = `
    <div class="tab-loading hidden"><div class="spinner"></div></div>
    <img class="tab-favicon hidden" src="" alt="">
    <span class="tab-title">New Tab</span>
    <button class="tab-close" title="Close tab">
      <svg width="10" height="10" viewBox="0 0 10 10"><line x1="1" y1="1" x2="9" y2="9" stroke="currentColor" stroke-width="1.5"/><line x1="9" y1="1" x2="1" y2="9" stroke="currentColor" stroke-width="1.5"/></svg>
    </button>
  `;

  tabEl.addEventListener('click', (e) => {
    if (!e.target.closest('.tab-close')) {
      activateTab(tabId);
    }
  });

  tabEl.addEventListener('auxclick', (e) => {
    if (e.button === 1) { // Middle click
      closeTab(tabId);
    }
  });

  tabEl.querySelector('.tab-close').addEventListener('click', (e) => {
    e.stopPropagation();
    closeTab(tabId);
  });

  dom.tabsContainer.appendChild(tabEl);

  if (isNewTab) {
    // Create new tab page
    const ntp = createNewTabPage(tabId);
    dom.webviewContainer.appendChild(ntp);
    tab.ntpElement = ntp;
  } else {
    // Create webview
    const webview = createWebview(tabId, url);
    dom.webviewContainer.appendChild(webview);
    tab.webview = webview;
  }

  if (activate) {
    activateTab(tabId);
  }

  return tabId;
}

function createNewTabPage(tabId) {
  const ntp = document.createElement('div');
  ntp.className = 'new-tab-page';
  ntp.dataset.tabId = tabId;

  ntp.innerHTML = `
    <div class="ntp-logo">
      SecureBrowser
      <small>PRIVATE &bull; SECURE &bull; FAST</small>
    </div>
    <div class="ntp-search-box">
      <svg width="18" height="18" viewBox="0 0 18 18"><circle cx="7.5" cy="7.5" r="5.5" stroke="currentColor" stroke-width="2" fill="none"/><line x1="12" y1="12" x2="16" y2="16" stroke="currentColor" stroke-width="2"/></svg>
      <input type="text" class="ntp-search-input" placeholder="Search the web securely...">
    </div>
    <div class="ntp-shortcuts">
      <a class="ntp-shortcut" data-url="https://duckduckgo.com">
        <div class="ntp-shortcut-icon">D</div>
        <span class="ntp-shortcut-label">DuckDuckGo</span>
      </a>
      <a class="ntp-shortcut" data-url="https://wikipedia.org">
        <div class="ntp-shortcut-icon">W</div>
        <span class="ntp-shortcut-label">Wikipedia</span>
      </a>
      <a class="ntp-shortcut" data-url="https://github.com">
        <div class="ntp-shortcut-icon">G</div>
        <span class="ntp-shortcut-label">GitHub</span>
      </a>
      <a class="ntp-shortcut" data-url="https://reddit.com">
        <div class="ntp-shortcut-icon">R</div>
        <span class="ntp-shortcut-label">Reddit</span>
      </a>
    </div>
  `;

  // Search input
  const searchInput = ntp.querySelector('.ntp-search-input');
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const url = formatUrl(searchInput.value);
      if (url) navigateTab(tabId, url);
    }
  });

  // Shortcuts
  ntp.querySelectorAll('.ntp-shortcut').forEach((shortcut) => {
    shortcut.addEventListener('click', () => {
      const url = shortcut.dataset.url;
      if (url) navigateTab(tabId, url);
    });
  });

  return ntp;
}

function createWebview(tabId, url) {
  const webview = document.createElement('webview');
  webview.dataset.tabId = tabId;
  webview.setAttribute('src', url);
  webview.setAttribute('partition', 'persist:main');
  webview.setAttribute('allowpopups', '');
  webview.setAttribute('webpreferences', 'contextIsolation=yes, sandbox=yes, enableWebSQL=no');

  // Event handlers
  webview.addEventListener('did-start-loading', () => {
    updateTabLoading(tabId, true);
  });

  webview.addEventListener('did-stop-loading', () => {
    updateTabLoading(tabId, false);
  });

  webview.addEventListener('did-navigate', (e) => {
    updateTabUrl(tabId, e.url);
    addToHistory(e.url, getTabTitle(tabId));
  });

  webview.addEventListener('did-navigate-in-page', (e) => {
    if (e.isMainFrame) {
      updateTabUrl(tabId, e.url);
    }
  });

  webview.addEventListener('page-title-updated', (e) => {
    updateTabTitle(tabId, e.title);
  });

  webview.addEventListener('page-favicon-updated', (e) => {
    if (e.favicons && e.favicons.length > 0) {
      updateTabFavicon(tabId, e.favicons[0]);
    }
  });

  webview.addEventListener('did-fail-load', (e) => {
    if (e.errorCode !== -3) { // Ignore aborted loads
      updateTabTitle(tabId, `Error: ${e.errorDescription}`);
    }
  });

  webview.addEventListener('update-target-url', (e) => {
    dom.statusText.textContent = e.url;
  });

  webview.addEventListener('new-window', (e) => {
    e.preventDefault();
    createTab(e.url, true);
  });

  webview.addEventListener('enter-html-full-screen', () => {
    document.body.classList.add('fullscreen');
  });

  webview.addEventListener('leave-html-full-screen', () => {
    document.body.classList.remove('fullscreen');
  });

  return webview;
}

function navigateTab(tabId, url) {
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab) return;

  tab.isNewTab = false;
  tab.url = url;

  // Remove NTP if exists
  if (tab.ntpElement) {
    tab.ntpElement.remove();
    tab.ntpElement = null;
  }

  // Create webview if needed
  if (!tab.webview) {
    const webview = createWebview(tabId, url);
    dom.webviewContainer.appendChild(webview);
    tab.webview = webview;
    if (state.activeTabId === tabId) {
      webview.classList.add('active');
    }
  } else {
    tab.webview.src = url;
  }

  if (state.activeTabId === tabId) {
    dom.urlInput.value = url;
    updateSecurityIndicator(url);
  }
}

function activateTab(tabId) {
  const prevTab = state.tabs.find((t) => t.id === state.activeTabId);
  if (prevTab) {
    // Deactivate previous tab
    const prevTabEl = dom.tabsContainer.querySelector(`[data-tab-id="${prevTab.id}"]`);
    if (prevTabEl) prevTabEl.classList.remove('active');
    if (prevTab.webview) prevTab.webview.classList.remove('active');
    if (prevTab.ntpElement) prevTab.ntpElement.classList.remove('active');
  }

  state.activeTabId = tabId;
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab) return;

  // Activate new tab
  const tabEl = dom.tabsContainer.querySelector(`[data-tab-id="${tabId}"]`);
  if (tabEl) {
    tabEl.classList.add('active');
    tabEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  if (tab.webview) {
    tab.webview.classList.add('active');
  }
  if (tab.ntpElement) {
    tab.ntpElement.classList.add('active');
    // Focus search input on NTP
    setTimeout(() => {
      const input = tab.ntpElement.querySelector('.ntp-search-input');
      if (input) input.focus();
    }, 50);
  }

  // Update URL bar
  dom.urlInput.value = tab.isNewTab ? '' : tab.url;
  updateSecurityIndicator(tab.url);
  updateNavButtons(tab);
  updateBookmarkButton(tab.url);

  if (tab.isNewTab) {
    dom.urlInput.focus();
  }
}

function closeTab(tabId) {
  const index = state.tabs.findIndex((t) => t.id === tabId);
  if (index === -1) return;

  const tab = state.tabs[index];

  // Remove DOM elements
  const tabEl = dom.tabsContainer.querySelector(`[data-tab-id="${tabId}"]`);
  if (tabEl) tabEl.remove();
  if (tab.webview) tab.webview.remove();
  if (tab.ntpElement) tab.ntpElement.remove();

  // Remove from state
  state.tabs.splice(index, 1);

  // If was the active tab, activate another
  if (state.activeTabId === tabId) {
    if (state.tabs.length === 0) {
      createTab(null, true);
    } else {
      const newIndex = Math.min(index, state.tabs.length - 1);
      activateTab(state.tabs[newIndex].id);
    }
  }
}

function updateTabLoading(tabId, loading) {
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab) return;
  tab.loading = loading;

  const tabEl = dom.tabsContainer.querySelector(`[data-tab-id="${tabId}"]`);
  if (!tabEl) return;

  const loadingEl = tabEl.querySelector('.tab-loading');
  const faviconEl = tabEl.querySelector('.tab-favicon');

  if (loading) {
    loadingEl.classList.remove('hidden');
    faviconEl.classList.add('hidden');
  } else {
    loadingEl.classList.add('hidden');
    if (tab.favicon) faviconEl.classList.remove('hidden');
  }
}

function updateTabTitle(tabId, title) {
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab) return;
  tab.title = title;

  const tabEl = dom.tabsContainer.querySelector(`[data-tab-id="${tabId}"]`);
  if (tabEl) {
    tabEl.querySelector('.tab-title').textContent = title;
    tabEl.title = title;
  }

  // Update history entry
  if (tab.url) {
    addToHistory(tab.url, title);
  }
}

function updateTabUrl(tabId, url) {
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab) return;
  tab.url = url;

  if (state.activeTabId === tabId) {
    dom.urlInput.value = url;
    updateSecurityIndicator(url);
    updateBookmarkButton(url);
  }

  // Update nav buttons
  if (tab.webview) {
    tab.canGoBack = tab.webview.canGoBack();
    tab.canGoForward = tab.webview.canGoForward();
    if (state.activeTabId === tabId) {
      updateNavButtons(tab);
    }
  }
}

function updateTabFavicon(tabId, faviconUrl) {
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab) return;
  tab.favicon = faviconUrl;

  const tabEl = dom.tabsContainer.querySelector(`[data-tab-id="${tabId}"]`);
  if (tabEl && !tab.loading) {
    const faviconEl = tabEl.querySelector('.tab-favicon');
    faviconEl.src = faviconUrl;
    faviconEl.classList.remove('hidden');
  }
}

function getTabTitle(tabId) {
  const tab = state.tabs.find((t) => t.id === tabId);
  return tab ? tab.title : '';
}

function getActiveTab() {
  return state.tabs.find((t) => t.id === state.activeTabId);
}

function getActiveWebview() {
  const tab = getActiveTab();
  return tab?.webview || null;
}

// ==================== Navigation ====================
function updateNavButtons(tab) {
  dom.btnBack.disabled = !tab?.canGoBack;
  dom.btnForward.disabled = !tab?.canGoForward;
}

function updateSecurityIndicator(url) {
  if (!url || url === '') {
    dom.securityIndicator.className = 'neutral';
    return;
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:') {
      dom.securityIndicator.className = 'secure';
    } else if (parsed.protocol === 'http:') {
      dom.securityIndicator.className = 'insecure';
    } else {
      dom.securityIndicator.className = 'neutral';
    }
  } catch {
    dom.securityIndicator.className = 'neutral';
  }
}

async function updateBookmarkButton(url) {
  if (!url) {
    dom.btnBookmark.classList.remove('bookmarked');
    return;
  }
  const isBookmarked = await window.secureBrowser.bookmarksIsBookmarked(url);
  if (isBookmarked) {
    dom.btnBookmark.classList.add('bookmarked');
  } else {
    dom.btnBookmark.classList.remove('bookmarked');
  }
}

function navigate(url) {
  const tab = getActiveTab();
  if (!tab) return;
  navigateTab(tab.id, url);
}

function goBack() {
  const wv = getActiveWebview();
  if (wv && wv.canGoBack()) wv.goBack();
}

function goForward() {
  const wv = getActiveWebview();
  if (wv && wv.canGoForward()) wv.goForward();
}

function reload() {
  const wv = getActiveWebview();
  if (wv) wv.reload();
}

function hardReload() {
  const wv = getActiveWebview();
  if (wv) wv.reloadIgnoringCache();
}

function goHome() {
  const tab = getActiveTab();
  if (tab) {
    if (tab.webview) {
      tab.webview.remove();
      tab.webview = null;
    }
    tab.isNewTab = true;
    tab.url = '';
    tab.title = 'New Tab';

    const tabEl = dom.tabsContainer.querySelector(`[data-tab-id="${tab.id}"]`);
    if (tabEl) tabEl.querySelector('.tab-title').textContent = 'New Tab';

    const ntp = createNewTabPage(tab.id);
    dom.webviewContainer.appendChild(ntp);
    tab.ntpElement = ntp;
    ntp.classList.add('active');

    dom.urlInput.value = '';
    updateSecurityIndicator('');
    updateNavButtons(tab);
  }
}

// ==================== History ====================
async function addToHistory(url, title) {
  if (!url || url.startsWith('file://') || url.startsWith('about:') || url.startsWith('data:')) return;
  try {
    await window.secureBrowser.historyAdd({ url, title });
  } catch {
    // Ignore
  }
}

// ==================== Find in Page ====================
function toggleFind() {
  state.findActive = !state.findActive;
  if (state.findActive) {
    dom.findBar.classList.remove('hidden');
    dom.findInput.focus();
    dom.findInput.select();
  } else {
    dom.findBar.classList.add('hidden');
    dom.findInput.value = '';
    dom.findResults.textContent = '0/0';
    const wv = getActiveWebview();
    if (wv) wv.stopFindInPage('clearSelection');
  }
}

function findInPage(text, forward = true) {
  const wv = getActiveWebview();
  if (!wv || !text) return;
  wv.findInPage(text, { forward, findNext: true });
  wv.addEventListener('found-in-page', (e) => {
    dom.findResults.textContent = `${e.result.activeMatchOrdinal}/${e.result.matches}`;
  }, { once: true });
}

// ==================== Panels ====================
function showPanel(title, content, showSearch = false) {
  dom.panelTitle.textContent = title;
  dom.panelContent.innerHTML = content;
  dom.panelSearchContainer.classList.toggle('hidden', !showSearch);
  dom.panelSearch.value = '';
  dom.panelOverlay.classList.remove('hidden');
}

function hidePanel() {
  dom.panelOverlay.classList.add('hidden');
}

async function showHistoryPanel() {
  const history = await window.secureBrowser.historyGet();
  let content = '';

  if (history.length === 0) {
    content = '<div class="panel-empty">No browsing history yet.</div>';
  } else {
    content = history.slice(0, 200).map((h) => `
      <div class="panel-item" data-url="${escapeHtml(h.url)}">
        <div class="panel-item-icon">${getFirstLetter(h.title)}</div>
        <div class="panel-item-info">
          <div class="panel-item-title">${escapeHtml(h.title)}</div>
          <div class="panel-item-url">${escapeHtml(h.url)}</div>
        </div>
        <span class="panel-item-time">${formatTime(h.timestamp)}</span>
      </div>
    `).join('');
  }

  content += `
    <div class="panel-actions">
      <button class="panel-btn panel-btn-danger" onclick="clearHistoryAction()">Clear All History</button>
    </div>
  `;

  showPanel('History', content, true);

  // Click handlers
  dom.panelContent.querySelectorAll('.panel-item').forEach((item) => {
    item.addEventListener('click', () => {
      const url = item.dataset.url;
      if (url) {
        hidePanel();
        createTab(url, true);
      }
    });
  });

  // Search handler
  dom.panelSearch.addEventListener('input', async () => {
    const query = dom.panelSearch.value;
    if (query) {
      const results = await window.secureBrowser.historySearch(query);
      updateHistoryResults(results);
    } else {
      updateHistoryResults(history);
    }
  });
}

function updateHistoryResults(items) {
  const container = dom.panelContent;
  const actionsHtml = container.querySelector('.panel-actions')?.outerHTML || '';

  let content = '';
  if (items.length === 0) {
    content = '<div class="panel-empty">No results found.</div>';
  } else {
    content = items.slice(0, 200).map((h) => `
      <div class="panel-item" data-url="${escapeHtml(h.url)}">
        <div class="panel-item-icon">${getFirstLetter(h.title)}</div>
        <div class="panel-item-info">
          <div class="panel-item-title">${escapeHtml(h.title)}</div>
          <div class="panel-item-url">${escapeHtml(h.url)}</div>
        </div>
        <span class="panel-item-time">${formatTime(h.timestamp)}</span>
      </div>
    `).join('');
  }

  container.innerHTML = content + actionsHtml;

  container.querySelectorAll('.panel-item').forEach((item) => {
    item.addEventListener('click', () => {
      const url = item.dataset.url;
      if (url) {
        hidePanel();
        createTab(url, true);
      }
    });
  });
}

async function clearHistoryAction() {
  await window.secureBrowser.historyClear();
  hidePanel();
}
// Make it globally accessible for onclick
window.clearHistoryAction = clearHistoryAction;

async function showBookmarksPanel() {
  const bookmarks = await window.secureBrowser.bookmarksGet();
  let content = '';

  if (bookmarks.length === 0) {
    content = '<div class="panel-empty">No bookmarks yet. Press Ctrl+D to bookmark a page.</div>';
  } else {
    content = bookmarks.map((b) => `
      <div class="panel-item" data-url="${escapeHtml(b.url)}">
        <div class="panel-item-icon">${getFirstLetter(b.title)}</div>
        <div class="panel-item-info">
          <div class="panel-item-title">${escapeHtml(b.title)}</div>
          <div class="panel-item-url">${escapeHtml(b.url)}</div>
        </div>
        <button class="panel-item-action" data-remove-url="${escapeHtml(b.url)}" title="Remove bookmark">
          <svg width="12" height="12" viewBox="0 0 12 12"><line x1="2" y1="2" x2="10" y2="10" stroke="currentColor" stroke-width="1.5"/><line x1="10" y1="2" x2="2" y2="10" stroke="currentColor" stroke-width="1.5"/></svg>
        </button>
      </div>
    `).join('');
  }

  showPanel('Bookmarks', content, true);

  // Click handlers
  dom.panelContent.querySelectorAll('.panel-item').forEach((item) => {
    item.addEventListener('click', (e) => {
      if (e.target.closest('.panel-item-action')) return;
      const url = item.dataset.url;
      if (url) {
        hidePanel();
        createTab(url, true);
      }
    });
  });

  // Remove handlers
  dom.panelContent.querySelectorAll('.panel-item-action').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const url = btn.dataset.removeUrl;
      await window.secureBrowser.bookmarksRemove(url);
      showBookmarksPanel(); // Refresh
    });
  });

  // Search handler
  dom.panelSearch.addEventListener('input', () => {
    const query = dom.panelSearch.value.toLowerCase();
    dom.panelContent.querySelectorAll('.panel-item').forEach((item) => {
      const title = item.querySelector('.panel-item-title')?.textContent?.toLowerCase() || '';
      const url = item.dataset.url?.toLowerCase() || '';
      item.style.display = (title.includes(query) || url.includes(query)) ? '' : 'none';
    });
  });
}

async function showDownloadsPanel() {
  const downloads = await window.secureBrowser.downloadsGet();
  let content = '';

  if (downloads.length === 0) {
    content = '<div class="panel-empty">No downloads yet.</div>';
  } else {
    content = downloads.map((d) => {
      const size = d.totalBytes ? `${(d.totalBytes / 1024 / 1024).toFixed(1)} MB` : 'Unknown size';
      return `
        <div class="panel-item">
          <div class="panel-item-icon">
            <svg width="16" height="16" viewBox="0 0 16 16"><path d="M8 1v9M4 7l4 4 4-4M2 12v2h12v-2" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>
          </div>
          <div class="panel-item-info">
            <div class="panel-item-title">${escapeHtml(d.filename)}</div>
            <div class="panel-item-url">${size} - ${d.state === 'completed' ? 'Complete' : d.state}</div>
          </div>
          <span class="panel-item-time">${formatTime(d.timestamp)}</span>
        </div>
      `;
    }).join('');
  }

  content += `
    <div class="panel-actions">
      <button class="panel-btn panel-btn-danger" onclick="clearDownloadsAction()">Clear Downloads</button>
    </div>
  `;

  showPanel('Downloads', content, false);
}

async function clearDownloadsAction() {
  await window.secureBrowser.downloadsClear();
  hidePanel();
}
window.clearDownloadsAction = clearDownloadsAction;

async function showSecurityPanel() {
  const settings = await window.secureBrowser.getSecuritySettings();

  const content = `
    <div class="security-section">
      <h3>Security Status</h3>
      <div class="security-stats">
        <div class="security-stat">
          <div class="security-stat-value">${settings.blockedCount}</div>
          <div class="security-stat-label">Ads/Trackers Blocked</div>
        </div>
        <div class="security-stat">
          <div class="security-stat-value">${settings.httpsEnforced ? 'ON' : 'OFF'}</div>
          <div class="security-stat-label">HTTPS Enforced</div>
        </div>
        <div class="security-stat">
          <div class="security-stat-value">${settings.dohEnabled ? 'ON' : 'OFF'}</div>
          <div class="security-stat-label">DNS-over-HTTPS</div>
        </div>
      </div>
    </div>

    <div class="security-section">
      <h3>Protection</h3>

      <div class="security-toggle">
        <div class="security-toggle-label">
          <span class="security-toggle-name">Ad & Tracker Blocking</span>
          <span class="security-toggle-desc">Block ads, trackers, and analytics scripts</span>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" id="toggle-adblock" ${settings.adBlockEnabled ? 'checked' : ''}>
          <span class="toggle-slider"></span>
        </label>
      </div>

      <div class="security-toggle">
        <div class="security-toggle-label">
          <span class="security-toggle-name">HTTPS Enforcement</span>
          <span class="security-toggle-desc">Automatically upgrade HTTP connections to HTTPS</span>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" id="toggle-https" ${settings.httpsEnforced ? 'checked' : ''}>
          <span class="toggle-slider"></span>
        </label>
      </div>

      <div class="security-toggle">
        <div class="security-toggle-label">
          <span class="security-toggle-name">Fingerprint Protection</span>
          <span class="security-toggle-desc">Randomize browser fingerprint to prevent tracking</span>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" id="toggle-fingerprint" ${settings.fingerprintProtection ? 'checked' : ''}>
          <span class="toggle-slider"></span>
        </label>
      </div>

      <div class="security-toggle">
        <div class="security-toggle-label">
          <span class="security-toggle-name">Tracking Protection</span>
          <span class="security-toggle-desc">Remove tracking headers and trim referrers</span>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" id="toggle-tracking" ${settings.trackingProtection ? 'checked' : ''}>
          <span class="toggle-slider"></span>
        </label>
      </div>
    </div>

    <div class="security-section">
      <h3>Cookie Policy</h3>
      <select class="cookie-select" id="cookie-policy">
        <option value="standard" ${settings.cookiePolicy === 'standard' ? 'selected' : ''}>Standard - Allow all cookies</option>
        <option value="strict" ${settings.cookiePolicy === 'strict' ? 'selected' : ''}>Strict - Block third-party cookies</option>
        <option value="block-all" ${settings.cookiePolicy === 'block-all' ? 'selected' : ''}>Block All Cookies</option>
      </select>
    </div>
  `;

  showPanel('Security Dashboard', content, false);

  // Toggle handlers
  document.getElementById('toggle-adblock')?.addEventListener('change', (e) => {
    window.secureBrowser.toggleAdBlock(e.target.checked);
  });
  document.getElementById('toggle-https')?.addEventListener('change', (e) => {
    window.secureBrowser.toggleHttps(e.target.checked);
  });
  document.getElementById('toggle-fingerprint')?.addEventListener('change', (e) => {
    window.secureBrowser.toggleFingerprint(e.target.checked);
  });
  document.getElementById('toggle-tracking')?.addEventListener('change', (e) => {
    window.secureBrowser.toggleTracking(e.target.checked);
  });
  document.getElementById('cookie-policy')?.addEventListener('change', (e) => {
    window.secureBrowser.setCookiePolicy(e.target.value);
  });
}

function showClearDataPanel() {
  const content = `
    <div class="clear-data-option">
      <input type="checkbox" id="clear-cache" checked>
      <label for="clear-cache">Cached files and images</label>
    </div>
    <div class="clear-data-option">
      <input type="checkbox" id="clear-cookies" checked>
      <label for="clear-cookies">Cookies and site data</label>
    </div>
    <div class="clear-data-option">
      <input type="checkbox" id="clear-localstorage">
      <label for="clear-localstorage">Local storage data</label>
    </div>
    <div class="clear-data-option">
      <input type="checkbox" id="clear-history" checked>
      <label for="clear-history">Browsing history</label>
    </div>
    <div class="panel-actions">
      <button class="panel-btn panel-btn-danger" id="btn-clear-data-confirm">Clear Data</button>
      <button class="panel-btn" id="btn-clear-data-cancel" style="background: var(--bg-tertiary)">Cancel</button>
    </div>
  `;

  showPanel('Clear Browsing Data', content, false);

  document.getElementById('btn-clear-data-confirm')?.addEventListener('click', async () => {
    await window.secureBrowser.clearBrowsingData({
      cache: document.getElementById('clear-cache')?.checked,
      cookies: document.getElementById('clear-cookies')?.checked,
      localStorage: document.getElementById('clear-localstorage')?.checked,
      history: document.getElementById('clear-history')?.checked,
    });
    hidePanel();
  });

  document.getElementById('btn-clear-data-cancel')?.addEventListener('click', hidePanel);
}

// ==================== Menu ====================
function toggleMenu() {
  state.menuOpen = !state.menuOpen;
  if (state.menuOpen) {
    const rect = dom.btnMenu.getBoundingClientRect();
    dom.dropdownMenu.style.top = `${rect.bottom + 4}px`;
    dom.dropdownMenu.style.right = `${window.innerWidth - rect.right}px`;
    dom.dropdownMenu.classList.remove('hidden');
  } else {
    dom.dropdownMenu.classList.add('hidden');
  }
}

function closeMenu() {
  state.menuOpen = false;
  dom.dropdownMenu.classList.add('hidden');
}

// ==================== Blocked Counter ====================
let blockedCountInterval = null;

async function updateBlockedCount() {
  try {
    const count = await window.secureBrowser.getBlockedCount();
    dom.statusBlockedCount.textContent = count;
    if (count > 0) {
      dom.blockedBadge.textContent = count > 99 ? '99+' : count;
      dom.blockedBadge.classList.remove('hidden');
    }
  } catch {
    // Ignore
  }
}

// ==================== Event Listeners ====================
function setupEventListeners() {
  // Window controls
  dom.btnMinimize.addEventListener('click', () => window.secureBrowser.minimize());
  dom.btnMaximize.addEventListener('click', () => window.secureBrowser.maximize());
  dom.btnClose.addEventListener('click', () => window.secureBrowser.close());

  // Navigation
  dom.btnBack.addEventListener('click', goBack);
  dom.btnForward.addEventListener('click', goForward);
  dom.btnReload.addEventListener('click', reload);
  dom.btnHome.addEventListener('click', goHome);
  dom.btnNewTab.addEventListener('click', () => createTab(null, true));

  // URL bar
  dom.urlInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const url = formatUrl(dom.urlInput.value);
      if (url) navigate(url);
    }
    if (e.key === 'Escape') {
      const tab = getActiveTab();
      dom.urlInput.value = tab?.url || '';
      dom.urlInput.blur();
    }
  });

  dom.urlInput.addEventListener('focus', () => {
    dom.urlInput.select();
  });

  // Bookmark
  dom.btnBookmark.addEventListener('click', async () => {
    const tab = getActiveTab();
    if (!tab || !tab.url) return;

    const isBookmarked = await window.secureBrowser.bookmarksIsBookmarked(tab.url);
    if (isBookmarked) {
      await window.secureBrowser.bookmarksRemove(tab.url);
    } else {
      await window.secureBrowser.bookmarksAdd({ url: tab.url, title: tab.title, favicon: tab.favicon });
    }
    updateBookmarkButton(tab.url);
  });

  // Shield / Security
  dom.btnShield.addEventListener('click', showSecurityPanel);

  // Downloads
  dom.btnDownloads.addEventListener('click', showDownloadsPanel);

  // Menu
  dom.btnMenu.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleMenu();
  });

  // Menu items
  dom.dropdownMenu.querySelectorAll('.menu-item').forEach((item) => {
    item.addEventListener('click', () => {
      const action = item.dataset.action;
      closeMenu();
      handleMenuAction(action);
    });
  });

  // Close menu on click outside
  document.addEventListener('click', (e) => {
    if (state.menuOpen && !dom.dropdownMenu.contains(e.target) && e.target !== dom.btnMenu) {
      closeMenu();
    }
  });

  // Find bar
  dom.findInput.addEventListener('input', () => {
    findInPage(dom.findInput.value);
  });

  dom.findInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      findInPage(dom.findInput.value, !e.shiftKey);
    }
    if (e.key === 'Escape') {
      toggleFind();
    }
  });

  dom.findPrev.addEventListener('click', () => findInPage(dom.findInput.value, false));
  dom.findNext.addEventListener('click', () => findInPage(dom.findInput.value, true));
  dom.findClose.addEventListener('click', toggleFind);

  // Panel close
  dom.panelClose.addEventListener('click', hidePanel);
  dom.panelOverlay.addEventListener('click', (e) => {
    if (e.target === dom.panelOverlay) hidePanel();
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    const ctrl = e.ctrlKey || e.metaKey;

    if (ctrl && e.key === 't') { e.preventDefault(); createTab(null, true); }
    if (ctrl && e.key === 'w') { e.preventDefault(); if (state.activeTabId) closeTab(state.activeTabId); }
    if (ctrl && e.key === 'l') { e.preventDefault(); dom.urlInput.focus(); dom.urlInput.select(); }
    if (ctrl && e.key === 'f') { e.preventDefault(); toggleFind(); }
    if (ctrl && e.key === 'h') { e.preventDefault(); showHistoryPanel(); }
    if (ctrl && e.shiftKey && e.key === 'B') { e.preventDefault(); showBookmarksPanel(); }
    if (ctrl && e.key === 'd') { e.preventDefault(); dom.btnBookmark.click(); }
    if (ctrl && e.key === 'r') { e.preventDefault(); reload(); }
    if (ctrl && e.shiftKey && e.key === 'R') { e.preventDefault(); hardReload(); }
    if (e.key === 'F5') { e.preventDefault(); reload(); }
    if (e.key === 'F11') { e.preventDefault(); /* handled by menu */ }
    if (e.key === 'F12') { e.preventDefault(); toggleDevTools(); }
    if (e.key === 'Escape' && state.findActive) { toggleFind(); }

    // Tab switching with Ctrl+1-9
    if (ctrl && e.key >= '1' && e.key <= '9') {
      e.preventDefault();
      const index = parseInt(e.key) - 1;
      if (e.key === '9') {
        // Ctrl+9 goes to last tab
        if (state.tabs.length > 0) {
          activateTab(state.tabs[state.tabs.length - 1].id);
        }
      } else if (index < state.tabs.length) {
        activateTab(state.tabs[index].id);
      }
    }

    // Ctrl+Tab / Ctrl+Shift+Tab for tab switching
    if (ctrl && e.key === 'Tab') {
      e.preventDefault();
      const currentIndex = state.tabs.findIndex((t) => t.id === state.activeTabId);
      if (e.shiftKey) {
        const prevIndex = (currentIndex - 1 + state.tabs.length) % state.tabs.length;
        activateTab(state.tabs[prevIndex].id);
      } else {
        const nextIndex = (currentIndex + 1) % state.tabs.length;
        activateTab(state.tabs[nextIndex].id);
      }
    }

    // Alt+Left/Right for back/forward
    if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); goBack(); }
    if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); goForward(); }
  });

  // IPC events from main process
  window.secureBrowser.on('new-tab', () => createTab(null, true));
  window.secureBrowser.on('close-current-tab', () => { if (state.activeTabId) closeTab(state.activeTabId); });
  window.secureBrowser.on('toggle-find', toggleFind);
  window.secureBrowser.on('reload-tab', reload);
  window.secureBrowser.on('hard-reload-tab', hardReload);
  window.secureBrowser.on('zoom-in', () => { const wv = getActiveWebview(); if (wv) window.secureBrowser.zoomIn(wv.getWebContentsId()); });
  window.secureBrowser.on('zoom-out', () => { const wv = getActiveWebview(); if (wv) window.secureBrowser.zoomOut(wv.getWebContentsId()); });
  window.secureBrowser.on('zoom-reset', () => { const wv = getActiveWebview(); if (wv) window.secureBrowser.zoomReset(wv.getWebContentsId()); });
  window.secureBrowser.on('toggle-devtools', toggleDevTools);
  window.secureBrowser.on('go-back', goBack);
  window.secureBrowser.on('go-forward', goForward);
  window.secureBrowser.on('show-history', showHistoryPanel);
  window.secureBrowser.on('clear-history', clearHistoryAction);
  window.secureBrowser.on('bookmark-page', () => dom.btnBookmark.click());
  window.secureBrowser.on('show-bookmarks', showBookmarksPanel);
  window.secureBrowser.on('show-security', showSecurityPanel);
  window.secureBrowser.on('show-clear-data', showClearDataPanel);
  window.secureBrowser.on('open-url-in-new-tab', (url) => createTab(url, true));

  // Download events
  window.secureBrowser.on('download-started', () => {
    dom.statusText.textContent = 'Download started...';
  });

  window.secureBrowser.on('download-updated', (record) => {
    if (record.totalBytes > 0) {
      const pct = Math.round((record.receivedBytes / record.totalBytes) * 100);
      dom.statusText.textContent = `Downloading ${record.filename}: ${pct}%`;
    }
  });

  window.secureBrowser.on('download-completed', (record) => {
    dom.statusText.textContent = record.state === 'completed'
      ? `Download complete: ${record.filename}`
      : `Download failed: ${record.filename}`;
  });

  // Update blocked count periodically
  blockedCountInterval = setInterval(updateBlockedCount, 5000);
  updateBlockedCount();
}

function handleMenuAction(action) {
  switch (action) {
    case 'new-tab': createTab(null, true); break;
    case 'history': showHistoryPanel(); break;
    case 'bookmarks': showBookmarksPanel(); break;
    case 'downloads': showDownloadsPanel(); break;
    case 'zoom-in': { const wv = getActiveWebview(); if (wv) window.secureBrowser.zoomIn(wv.getWebContentsId()); break; }
    case 'zoom-out': { const wv = getActiveWebview(); if (wv) window.secureBrowser.zoomOut(wv.getWebContentsId()); break; }
    case 'zoom-reset': { const wv = getActiveWebview(); if (wv) window.secureBrowser.zoomReset(wv.getWebContentsId()); break; }
    case 'find': toggleFind(); break;
    case 'print': { const wv = getActiveWebview(); if (wv) window.secureBrowser.printPage(wv.getWebContentsId()); break; }
    case 'devtools': toggleDevTools(); break;
    case 'security': showSecurityPanel(); break;
    case 'clear-data': showClearDataPanel(); break;
    case 'dark-mode': toggleDarkMode(); break;
  }
}

function toggleDevTools() {
  const wv = getActiveWebview();
  if (wv) {
    if (wv.isDevToolsOpened()) {
      wv.closeDevTools();
    } else {
      wv.openDevTools();
    }
  }
}

async function toggleDarkMode() {
  const isDark = await window.secureBrowser.toggleDarkMode();
  document.body.classList.toggle('dark-mode', isDark);
  state.darkMode = isDark;
}

// ==================== Initialize ====================
async function init() {
  // Check dark mode
  const isDark = await window.secureBrowser.getDarkMode();
  if (isDark) {
    document.body.classList.add('dark-mode');
    state.darkMode = true;
  }

  setupEventListeners();

  // Create initial tab
  createTab(null, true);
}

// Start
init();
