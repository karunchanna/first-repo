# Secure Browser

A security-focused web browser built with Electron, featuring built-in ad blocking, HTTPS enforcement, fingerprint protection, and privacy controls.

## Features

### Core Browser Features
- **Tabbed browsing** with Ctrl+T, Ctrl+W, Ctrl+Tab, middle-click to close
- **Navigation** - back, forward, reload, hard reload, home
- **Address bar** with URL/search auto-detection (DuckDuckGo as default search)
- **Bookmarks** - add/remove/view bookmarks (Ctrl+D, Ctrl+Shift+B)
- **History** - full browsing history with search (Ctrl+H)
- **Downloads** - download manager with progress tracking
- **Find in page** (Ctrl+F)
- **Zoom** controls (Ctrl+/-, Ctrl+0)
- **Print** support (Ctrl+P)
- **Developer Tools** (F12)
- **Dark/Light theme** toggle
- **Keyboard shortcuts** matching Chrome conventions
- **New Tab page** with search bar and quick shortcuts

### Security Features
- **Ad & Tracker Blocking** - blocks requests to 60+ known ad/tracker domains and URL patterns
- **HTTPS Enforcement** - automatically upgrades HTTP to HTTPS
- **Fingerprint Protection** - randomizes canvas, WebGL, audio, and other fingerprinting vectors
- **Tracking Protection** - strips tracking headers, trims cross-origin referrers
- **Cookie Controls** - standard, strict (block third-party), or block all
- **DNS-over-HTTPS** - uses Cloudflare's DoH by default
- **Content Security Policy** headers enforced
- **Certificate error rejection** - never allows insecure certificates
- **Sandboxed rendering** - all web content runs in sandboxed processes
- **Context isolation** - strict separation between browser chrome and web content
- **Permission controls** - dangerous permissions (camera, mic, location) blocked by default
- **Security Dashboard** - visual panel showing protection status and blocked count

### Architecture
- **Main Process** (`src/main/`) - Electron main process with security hardening
- **Renderer** (`src/renderer/`) - Browser UI (HTML/CSS/JS)
- **Preload** (`src/preload/`) - Secure IPC bridge with context isolation
- **Security** (`src/security/`) - Ad blocker, HTTPS enforcer, privacy guard modules

## Getting Started

### Prerequisites
- Node.js 18+
- npm

### Install & Run

```bash
npm install
npm start
```

### Build

```bash
# Linux
npm run build:linux

# macOS
npm run build:mac

# Windows
npm run build:win
```

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| Ctrl+T | New tab |
| Ctrl+W | Close tab |
| Ctrl+Tab | Next tab |
| Ctrl+Shift+Tab | Previous tab |
| Ctrl+1-9 | Switch to tab N |
| Ctrl+L | Focus address bar |
| Ctrl+D | Bookmark page |
| Ctrl+Shift+B | Show bookmarks |
| Ctrl+H | Show history |
| Ctrl+F | Find in page |
| Ctrl+R / F5 | Reload |
| Ctrl+Shift+R | Hard reload |
| Ctrl++/- | Zoom in/out |
| Ctrl+0 | Reset zoom |
| F11 | Toggle fullscreen |
| F12 | Developer tools |
| Alt+Left | Back |
| Alt+Right | Forward |
| Ctrl+Shift+Delete | Clear browsing data |

## License

MIT
