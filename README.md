# OmniSub

![OmniSub — Quick Setup](docs/install-guide.png)

Privacy-first, **100% on-device live subtitle translator** for **YouTube, Netflix, Amazon Prime Video**, and standard HTML5 video sites.

No cloud APIs, no tracking, no per-token costs, and near-zero latency.

| Browser | On-Device Engine | Install |
|---|---|---|
| **Safari (macOS)** | Native **Apple `Translation`** + `NaturalLanguage` | `OmniSub.dmg` (drag to `/Applications`) |
| **Chrome / Edge / Brave / Arc** | Built-in browser `Translator` API | `omnisub-chrome.zip` (or unpacked `extension/`) |

---

## Highlights

- **100% On-Device & Private:** Subtitles are translated locally on your machine — nothing is sent to external servers and no browsing history is collected.
- **Near-Zero Latency:** Reads captions directly from the player DOM (DRM-proof on Netflix & Prime Video), uses a `15 ms` coalesce window, LRU caching with in-flight deduplication, and pre-warmed Apple `TranslationSession` instances.
- **Smart Subtitle Pre-Processing (`0 ms` cost):**
  - Splits two-speaker lines (`- Wait.` / `- Why?` and inline `- Hold on. - No time!`) so turn-taking stays intact.
  - Joins wrapped single-speaker lines into coherent sentences for more natural translation word order (especially English → Korean).
  - Preserves speaker labels (`MARK: ...`) and skips pure SDH sound tags (`[sighs]`, `(distant thunder)`, `♪ music ♪`).
  - Collapses overlapping rolling lines on YouTube auto-generated captions.
- **Clean, Browser-Aware Popup:**
  - Main menu shows only status, **Language**, **Display** (`Dual` / `Translated Only`), and **Hide Original CC**.
  - Collapsible **Settings** with tactile `− / +` steppers for **Size**, **Vertical**, **Horizontal**, one-click **Opacity** pills (`0% / 50% / 80% / 100%`), and **Drag on Video**.
  - Collapsible **Diagnostics** with live site/caption status, latency, **Pick Subtitle Box**, and **Copy Debug Info**.
- **Supported Languages:** Korean (`ko`), Japanese (`ja`), Simplified Chinese (`zh-Hans`), and Spanish (`es`) — easy to extend.

---

## Quick Start

For full step-by-step instructions, troubleshooting, and FAQ, see **[docs/USER_GUIDE.md](docs/USER_GUIDE.md)**.

### Safari (macOS)
1. Download or build **`dist/OmniSub.dmg`**, open it, and drag **OmniSub** into `/Applications`.
2. Download your target language pack in **System Settings → General → Language & Region → Translation Languages**.
3. Open **OmniSub** once, then enable it in **Safari → Settings → Extensions** and allow access to your streaming sites.
   - *Unsigned dev builds only:* Enable **Safari → Settings → Developer → Allow Unsigned Extensions** (Safari resets this toggle after quitting until signed with an Apple Developer ID).
4. Open a video with **English CC** turned on and enjoy!

### Chrome / Edge
1. Download or build **`dist/omnisub-chrome.zip`** and unzip it (or use the `extension/` folder directly).
2. Open `chrome://extensions` (or `edge://extensions`) and enable **Developer mode**.
3. Click **Load unpacked** and select the unzipped folder (or `extension/`).
4. Open a video with **English CC** turned on, click the **OmniSub** icon, and click **Download Pack** once if prompted.

---

## Building From Source

### Requirements
- **Tests & Chrome package:** Node.js 18+ and Python 3
- **Safari `.app` / `.dmg`:** macOS 26+ with Xcode (for the Safari Web Extension target and headless Apple `Translation` API)

### Commands
```bash
# Run unit tests
node --test tests/core.test.js

# Build clean Chrome Web Store package -> dist/omnisub-chrome.zip
./scripts/package_chrome.sh

# Sync extension/, test, build Release app, and package -> dist/OmniSub.dmg
./scripts/build_dmg.sh

# Optional: sign with an Apple Developer ID certificate
DEVELOPER_ID="Developer ID Application: Your Name (TEAMID)" ./scripts/build_dmg.sh
```

---

## Project Layout

```text
.
├── extension/                   # Shared cross-browser Manifest V3 source
│   ├── manifest.json
│   ├── background.js            # Engine router (Safari native / Apple HTTP / Chrome built-in)
│   ├── offscreen.html / .js     # Extension-origin host for Chrome's Translator API
│   ├── src/
│   │   ├── config.js            # Language registry, defaults, storage helpers
│   │   ├── detect.js            # Fast local English detector
│   │   ├── subtitle.js          # Two-speaker, SDH, wrapped-sentence & rolling-caption parser
│   │   ├── cache.js             # LRU cache + in-flight deduplication
│   │   ├── overlay.js / .css    # Fullscreen-aware overlay, styling & drag-to-move
│   │   ├── content.js           # Coordinator, SPA navigation watcher & live settings push
│   │   └── adapters/
│   │       ├── youtube.js
│   │       ├── netflix.js
│   │       ├── prime.js
│   │       ├── html5.js         # Generic <video>.textTracks adapter
│   │       └── picker.js        # Custom subtitle element picker + built-in fallback
│   ├── popup/                   # Minimal, browser-aware popup UI
│   └── icons/                   # Extension PNG icons (16, 32, 48, 128)
├── safari-app/                  # Native Xcode macOS host app + Safari Web Extension (.appex)
├── apple-bridge/                # Optional standalone Swift HTTP bridge (127.0.0.1:48231)
├── scripts/
│   ├── build_dmg.sh             # Sync, test, Release build & DMG packager
│   └── package_chrome.sh        # Clean Chrome Web Store zip packager
├── docs/
│   ├── USER_GUIDE.md            # Complete user & troubleshooting guide
│   └── install-guide.png        # One-image quick setup visual
└── tests/
    └── core.test.js             # Node unit tests
```

---

## Adding More Languages
1. Add the language entry to `LANGUAGES` in `extension/src/config.js`.
2. Add the language code to `supportedTargets` in `apple-bridge/Sources/AppleBridge/main.swift`.
3. Rebuild packages via `./scripts/package_chrome.sh` and `./scripts/build_dmg.sh`.
4. Download the matching language pack in macOS **Translation Languages** (Safari) or via the popup button (Chrome).
