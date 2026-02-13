'use strict';

/**
 * Ad and tracker blocking engine.
 * Uses pattern matching against known ad/tracker domains and URL patterns.
 */
class AdBlocker {
  constructor(session) {
    this.session = session;
    this._enabled = false;
    this._blockedCount = 0;
    this._handler = null;

    // Common ad/tracker domain patterns
    this._blockedDomains = new Set([
      'doubleclick.net',
      'googlesyndication.com',
      'googleadservices.com',
      'google-analytics.com',
      'googletagmanager.com',
      'googletagservices.com',
      'adservice.google.com',
      'pagead2.googlesyndication.com',
      'facebook.com/tr',
      'connect.facebook.net',
      'analytics.facebook.com',
      'ads.twitter.com',
      'analytics.twitter.com',
      'ad.doubleclick.net',
      'stats.g.doubleclick.net',
      'cm.g.doubleclick.net',
      'adnxs.com',
      'adsrvr.org',
      'adtechus.com',
      'advertising.com',
      'amazon-adsystem.com',
      'bidswitch.net',
      'bluekai.com',
      'casalemedia.com',
      'chartbeat.com',
      'criteo.com',
      'criteo.net',
      'demdex.net',
      'exelator.com',
      'eyeota.net',
      'hotjar.com',
      'krxd.net',
      'liadm.com',
      'mathtag.com',
      'mixpanel.com',
      'moatads.com',
      'mookie1.com',
      'openx.net',
      'outbrain.com',
      'pubmatic.com',
      'quantserve.com',
      'rubiconproject.com',
      'scorecardresearch.com',
      'segment.com',
      'segment.io',
      'sharethrough.com',
      'smaato.net',
      'smartadserver.com',
      'taboola.com',
      'tapad.com',
      'teads.tv',
      'tremorhub.com',
      'tribalfusion.com',
      'turn.com',
      'yieldmo.com',
      'zedo.com',
    ]);

    // URL patterns to block
    this._blockedPatterns = [
      /\/ads\//i,
      /\/ad\//i,
      /\/adserver/i,
      /\/adframe/i,
      /\/adclick/i,
      /\/adview/i,
      /\/banner\/ad/i,
      /\/popunder/i,
      /\/popup_ad/i,
      /\/tracking\//i,
      /\/tracker\//i,
      /\/pixel\//i,
      /\/beacon\//i,
      /\.gif\?.*click/i,
      /\/analytics\.js/i,
      /\/gtag\/js/i,
      /\/fbevents\.js/i,
    ];

    // Resource types to check
    this._blockedResourceTypes = new Set([
      'script',
      'image',
      'stylesheet',
      'subFrame',
      'xmlhttprequest',
      'ping',
    ]);
  }

  isEnabled() {
    return this._enabled;
  }

  getBlockedCount() {
    return this._blockedCount;
  }

  setEnabled(enabled) {
    this._enabled = enabled;
    if (enabled) {
      this._install();
    } else {
      this._uninstall();
    }
  }

  _isDomainBlocked(hostname) {
    if (this._blockedDomains.has(hostname)) return true;
    // Check parent domains
    const parts = hostname.split('.');
    for (let i = 1; i < parts.length - 1; i++) {
      const parent = parts.slice(i).join('.');
      if (this._blockedDomains.has(parent)) return true;
    }
    return false;
  }

  _isUrlBlocked(url) {
    return this._blockedPatterns.some((pattern) => pattern.test(url));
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
        const hostname = url.hostname;

        if (this._isDomainBlocked(hostname) || this._isUrlBlocked(details.url)) {
          this._blockedCount++;
          callback({ cancel: true });
          return;
        }
      } catch {
        // Invalid URL, let it through
      }

      callback({});
    };

    this.session.webRequest.onBeforeRequest(
      { urls: ['*://*/*'] },
      this._handler
    );
  }

  _uninstall() {
    if (this._handler) {
      this.session.webRequest.onBeforeRequest(null);
      this._handler = null;
    }
  }
}

module.exports = { AdBlocker };
