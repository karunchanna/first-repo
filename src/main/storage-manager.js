'use strict';

const fs = require('fs');
const path = require('path');

class StorageManager {
  constructor(userDataPath) {
    this.dataDir = path.join(userDataPath, 'browser-data');
    this.historyFile = path.join(this.dataDir, 'history.json');
    this.bookmarksFile = path.join(this.dataDir, 'bookmarks.json');
    this.settingsFile = path.join(this.dataDir, 'settings.json');
    this.downloadsFile = path.join(this.dataDir, 'downloads.json');

    this._ensureDir();
    this._history = this._loadJSON(this.historyFile, []);
    this._bookmarks = this._loadJSON(this.bookmarksFile, []);
    this._settings = this._loadJSON(this.settingsFile, {});
    this._downloads = this._loadJSON(this.downloadsFile, []);
  }

  _ensureDir() {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
  }

  _loadJSON(filePath, defaultValue) {
    try {
      if (fs.existsSync(filePath)) {
        return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      }
    } catch {
      // Corrupted file, reset
    }
    return defaultValue;
  }

  _saveJSON(filePath, data) {
    try {
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    } catch {
      // Ignore write errors
    }
  }

  // Generic key-value storage
  get(key) {
    return this._settings[key];
  }

  set(key, value) {
    this._settings[key] = value;
    this._saveJSON(this.settingsFile, this._settings);
  }

  delete(key) {
    delete this._settings[key];
    this._saveJSON(this.settingsFile, this._settings);
  }

  // History
  addHistory(entry) {
    const record = {
      url: entry.url,
      title: entry.title || entry.url,
      timestamp: Date.now(),
      favicon: entry.favicon || null,
    };
    this._history.unshift(record);
    // Keep last 10000 entries
    if (this._history.length > 10000) {
      this._history = this._history.slice(0, 10000);
    }
    this._saveJSON(this.historyFile, this._history);
    return record;
  }

  getHistory() {
    return this._history;
  }

  searchHistory(query) {
    const lower = query.toLowerCase();
    return this._history.filter(
      (h) => h.url.toLowerCase().includes(lower) || h.title.toLowerCase().includes(lower)
    );
  }

  clearHistory() {
    this._history = [];
    this._saveJSON(this.historyFile, this._history);
  }

  // Bookmarks
  addBookmark(bookmark) {
    const record = {
      url: bookmark.url,
      title: bookmark.title || bookmark.url,
      favicon: bookmark.favicon || null,
      createdAt: Date.now(),
    };
    // Don't duplicate
    if (!this._bookmarks.find((b) => b.url === record.url)) {
      this._bookmarks.unshift(record);
      this._saveJSON(this.bookmarksFile, this._bookmarks);
    }
    return record;
  }

  getBookmarks() {
    return this._bookmarks;
  }

  removeBookmark(url) {
    this._bookmarks = this._bookmarks.filter((b) => b.url !== url);
    this._saveJSON(this.bookmarksFile, this._bookmarks);
  }

  isBookmarked(url) {
    return this._bookmarks.some((b) => b.url === url);
  }

  // Downloads
  addDownload(download) {
    this._downloads.unshift(download);
    if (this._downloads.length > 500) {
      this._downloads = this._downloads.slice(0, 500);
    }
    this._saveJSON(this.downloadsFile, this._downloads);
  }

  getDownloads() {
    return this._downloads;
  }

  clearDownloads() {
    this._downloads = [];
    this._saveJSON(this.downloadsFile, this._downloads);
  }
}

module.exports = { StorageManager };
