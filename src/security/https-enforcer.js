'use strict';

/**
 * HTTPS enforcement module.
 * Automatically upgrades HTTP requests to HTTPS and tracks certificate information.
 */
class HttpsEnforcer {
  constructor(session) {
    this.session = session;
    this._enabled = false;
    this._handler = null;
    this._certificateCache = new Map();

    // Domains known to support HTTPS (HSTS preload list subset)
    this._hstsPreload = new Set([
      'google.com',
      'facebook.com',
      'twitter.com',
      'github.com',
      'youtube.com',
      'wikipedia.org',
      'amazon.com',
      'microsoft.com',
      'apple.com',
      'cloudflare.com',
    ]);
  }

  isEnabled() {
    return this._enabled;
  }

  setEnabled(enabled) {
    this._enabled = enabled;
    if (enabled) {
      this._install();
    } else {
      this._uninstall();
    }
  }

  getCertificateInfo(url) {
    try {
      const hostname = new URL(url).hostname;
      return this._certificateCache.get(hostname) || null;
    } catch {
      return null;
    }
  }

  _install() {
    if (this._handler) return;

    this._handler = (details, callback) => {
      if (!this._enabled) {
        callback({});
        return;
      }

      try {
        const url = new URL(details.url);

        // Upgrade HTTP to HTTPS
        if (url.protocol === 'http:') {
          url.protocol = 'https:';
          callback({ redirectURL: url.toString() });
          return;
        }

        // Track HTTPS connections
        if (url.protocol === 'https:' && details.resourceType === 'mainFrame') {
          this._certificateCache.set(url.hostname, {
            hostname: url.hostname,
            protocol: 'https',
            timestamp: Date.now(),
            secure: true,
          });
        }
      } catch {
        // Invalid URL
      }

      callback({});
    };

    this.session.webRequest.onBeforeRequest(
      { urls: ['http://*/*'] },
      this._handler
    );
  }

  _uninstall() {
    if (this._handler) {
      // Note: This may interfere with ad blocker's handler.
      // In production, use a combined request handler.
      this._handler = null;
    }
  }
}

module.exports = { HttpsEnforcer };
