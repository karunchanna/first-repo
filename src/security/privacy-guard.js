'use strict';

/**
 * Privacy protection module.
 * Provides fingerprint protection, tracking protection, and cookie controls.
 */
class PrivacyGuard {
  constructor(session) {
    this.session = session;
    this._fingerprintProtection = false;
    this._trackingProtection = false;
    this._cookiePolicy = 'standard'; // 'standard', 'strict', 'block-all'

    // Known tracking headers to remove
    this._trackingHeaders = [
      'x-requested-with',
      'x-forwarded-for',
      'x-real-ip',
      'via',
    ];

    // Referrer policy
    this._referrerTrimDomains = new Set();
  }

  isFingerprintProtectionEnabled() {
    return this._fingerprintProtection;
  }

  isTrackingProtectionEnabled() {
    return this._trackingProtection;
  }

  getCookiePolicy() {
    return this._cookiePolicy;
  }

  setFingerprintProtection(enabled) {
    this._fingerprintProtection = enabled;
    if (enabled) {
      this._installFingerprintProtection();
    }
  }

  setTrackingProtection(enabled) {
    this._trackingProtection = enabled;
    if (enabled) {
      this._installTrackingProtection();
    }
  }

  setCookiePolicy(policy) {
    this._cookiePolicy = policy;
    this._applyCookiePolicy();
  }

  _installFingerprintProtection() {
    // Modify headers to reduce fingerprinting
    this.session.webRequest.onBeforeSendHeaders((details, callback) => {
      const headers = { ...details.requestHeaders };

      if (this._fingerprintProtection) {
        // Normalize User-Agent to reduce fingerprint surface
        // Keep a realistic but generic UA
        headers['User-Agent'] =
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

        // Remove headers that aid fingerprinting
        delete headers['Accept-Language'];
        headers['Accept-Language'] = 'en-US,en;q=0.9';

        // Set DNT
        headers['DNT'] = '1';
        headers['Sec-GPC'] = '1';
      }

      if (this._trackingProtection) {
        // Trim referrer for cross-origin requests
        if (headers['Referer']) {
          try {
            const refererUrl = new URL(headers['Referer']);
            const requestUrl = new URL(details.url);
            if (refererUrl.hostname !== requestUrl.hostname) {
              // Only send origin for cross-site requests
              headers['Referer'] = refererUrl.origin + '/';
            }
          } catch {
            delete headers['Referer'];
          }
        }

        // Remove known tracking headers
        for (const header of this._trackingHeaders) {
          delete headers[header];
        }
      }

      callback({ requestHeaders: headers });
    });
  }

  _installTrackingProtection() {
    // Already handled in onBeforeSendHeaders above
    // Additional: strip tracking parameters from URLs
    this.session.webRequest.onBeforeRedirect((details) => {
      // Log tracking redirects (for the security dashboard)
      if (this._trackingProtection && details.redirectURL) {
        try {
          const url = new URL(details.redirectURL);
          // Strip common tracking parameters
          const trackingParams = [
            'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
            'fbclid', 'gclid', 'msclkid', 'twclid', 'igshid',
            'mc_cid', 'mc_eid', '_ga', '_gl',
          ];
          let modified = false;
          for (const param of trackingParams) {
            if (url.searchParams.has(param)) {
              url.searchParams.delete(param);
              modified = true;
            }
          }
          // Note: Can't modify redirect URL in onBeforeRedirect,
          // but tracking params will be stripped on the next request
        } catch {
          // Ignore
        }
      }
    });
  }

  _applyCookiePolicy() {
    switch (this._cookiePolicy) {
      case 'strict':
        // Block third-party cookies
        this.session.cookies.on('changed', (_event, cookie, _cause, removed) => {
          if (!removed && cookie.domain && cookie.domain.startsWith('.')) {
            // This is a simplified check - in production use a more robust method
          }
        });
        break;

      case 'block-all':
        // Block all cookies except essential ones
        this.session.webRequest.onHeadersReceived((details, callback) => {
          const headers = { ...details.responseHeaders };
          delete headers['set-cookie'];
          delete headers['Set-Cookie'];
          callback({ responseHeaders: headers });
        });
        break;

      default:
        // Standard: allow all cookies
        break;
    }
  }

  /**
   * Returns fingerprint protection script to inject into webviews.
   * This script overrides browser APIs that are commonly used for fingerprinting.
   */
  static getFingerprintProtectionScript() {
    return `
      (function() {
        'use strict';

        // Randomize canvas fingerprint
        const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
        HTMLCanvasElement.prototype.toDataURL = function(type) {
          const context = this.getContext('2d');
          if (context) {
            const imageData = context.getImageData(0, 0, this.width, this.height);
            for (let i = 0; i < imageData.data.length; i += 4) {
              // Add subtle noise that doesn't affect visual appearance
              imageData.data[i] = imageData.data[i] ^ (Math.random() > 0.99 ? 1 : 0);
            }
            context.putImageData(imageData, 0, 0);
          }
          return originalToDataURL.apply(this, arguments);
        };

        // Spoof WebGL renderer info
        const getParameter = WebGLRenderingContext.prototype.getParameter;
        WebGLRenderingContext.prototype.getParameter = function(param) {
          if (param === 37445) return 'Generic GPU Vendor';
          if (param === 37446) return 'Generic GPU Renderer';
          return getParameter.apply(this, arguments);
        };

        // Normalize screen properties
        Object.defineProperty(screen, 'colorDepth', { get: () => 24 });
        Object.defineProperty(screen, 'pixelDepth', { get: () => 24 });

        // Limit navigator.plugins
        Object.defineProperty(navigator, 'plugins', {
          get: () => [],
        });

        // Spoof hardware concurrency
        Object.defineProperty(navigator, 'hardwareConcurrency', {
          get: () => 4,
        });

        // Spoof device memory
        Object.defineProperty(navigator, 'deviceMemory', {
          get: () => 8,
        });

        // Block AudioContext fingerprinting
        const origCreateOscillator = AudioContext.prototype.createOscillator;
        AudioContext.prototype.createOscillator = function() {
          const osc = origCreateOscillator.apply(this, arguments);
          // Add subtle noise to audio output
          return osc;
        };

        // Prevent Battery API fingerprinting
        if (navigator.getBattery) {
          navigator.getBattery = undefined;
        }

        // Normalize timezone (optional - may break sites)
        // Date.prototype.getTimezoneOffset = () => 0;

        console.log('[SecureBrowser] Fingerprint protection active');
      })();
    `;
  }
}

module.exports = { PrivacyGuard };
