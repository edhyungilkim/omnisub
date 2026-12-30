# OmniSub User Guide

![OmniSub — Quick Setup](install-guide.png)

Welcome to **OmniSub** — a fast, 100% on-device live subtitle translator for **Safari (macOS)** and **Chrome / Edge**.

---

## 1. Installation

### Safari (macOS)

> **Note:** End users do **not** need Xcode to run a packaged `OmniSub.dmg` (only developers building from source need Xcode).

1. **Install the app:** Open `OmniSub.dmg` and drag **OmniSub.app** into `/Applications`.
2. **Download your target language pack (one-time):**
   - Open **System Settings → General → Language & Region → Translation Languages**.
   - Download the language you want to translate into (e.g., **Korean**, **Japanese**, **Simplified Chinese**, or **Spanish**).
   - *Note:* You do **not** need to enable macOS's system-wide **"On-Device Mode"** — OmniSub uses Apple's strictly on-device `TranslationSession` API directly.

   ![macOS Translation Languages Guide](screenshot-language-settings.png)

3. **First launch:** Open **OmniSub** from `/Applications` once so macOS registers the Safari extension, then click **Open Safari Extensions Settings**.
   - *Unsigned build note:* If macOS shows an *"unidentified developer"* prompt, right-click `OmniSub.app` → **Open** once (or run `xattr -cr /Applications/OmniSub.app`).

   ![OmniSub Welcome Screen](screenshot-welcome.png)

4. **Enable in Safari:**
   - Open **Safari → Settings → Advanced** and check **Show features for web developers** *(needed only for unsigned builds)*.
   - Open **Safari → Settings → Developer** and check **Allow Unsigned Extensions** *(unsigned builds only — Safari resets this toggle when Safari quits)*.
   - Open **Safari → Settings → Extensions**, check **OmniSub**, and click **Always Allow on Every Website…** (or **Edit Websites…** to allow specific sites such as `youtube.com`, `netflix.com`, and `primevideo.com`).

   ![Safari Extensions Settings Guide](screenshot-safari-settings.png)
5. **Confirm ready:** Open a video with **English CC** turned on, click the **OmniSub** toolbar icon, and verify it displays **`Apple On-Device: Ready ✓`**.

### Chrome / Edge / Brave / Arc

1. Unzip `omnisub-chrome.zip` (or use the repository's `extension/` folder).
2. Open `chrome://extensions` (or `edge://extensions`).
3. Turn on **Developer mode** (top-right).
4. Click **Load unpacked** and choose the unzipped folder.
5. Open a video with **English CC** turned on and click the **OmniSub** icon in the toolbar.
   - If the popup shows **Download Pack**, click it once to download the browser's local on-device translation model.
   - Once finished, it shows **`On-Device Pack: Ready ✓`** and stays enabled across browser restarts.

---

## 2. Using OmniSub

![OmniSub Extension Popup](screenshot-popup.png)

### Main Menu
- **Top Toggle (On/Off):** Instantly enables or pauses live translation.
- **Status Badge:** Confirms your local translation engine is **`Ready ✓`**, or tells you what one-time step is missing (e.g., `Pack needed`).
- **Language:** Choose your target language (`Korean`, `Japanese`, `Chinese (Simplified)`, or `Spanish`).
- **Display:**
  - **Dual (EN + Translated):** Shows the original English line above the translated line.
  - **Translated Only:** Shows only the translated line.
- **Hide Original CC:** On by default. Visually hides the streaming player's built-in subtitles while keeping them readable to OmniSub, preventing duplicate lines.

### Settings (Collapsible)
Click **Settings** in the popup to customize subtitles live on the video:
- **Size (`− / +`):** Adjust font size from `14px` to `44px`.
- **Vertical (`− / +`):** Move subtitles up or down (`2%–85%`).
- **Horizontal (`− / +`):** Move subtitles left or right (`10%–90%`, centered at `50%`).
- **Opacity (`0% / 50% / 80% / 100%`):** One-click backdrop transparency. At `0%`, a crisp dark text outline turns on automatically so text stays legible over bright scenes.
- **Drag on Video:** Unlocks a dashed drag handle right on the video so you can drag the subtitle box anywhere — double-click the box when finished to save.
- **Reset Pos:** Snaps the subtitle box back to bottom-center (`10% / 50%`).
- **Engine *(Chrome/Edge only)*:** Leave on **Auto (Recommended)** unless you run the optional standalone Swift `apple-bridge` server.

### Diagnostics (Collapsible)
- **Site:** Shows which subtitle adapter is active (`YouTube CC`, `Netflix TimedText`, `Prime Video CC`, `HTML5 textTracks`, or `Custom Selector`).
- **Captured CC:** Live preview of the latest subtitle text read from the player.
- **Latency:** Last translation round-trip time and cache hit count.
- **Pick Subtitle Box:** Interactive click-to-select tool for unlisted video websites. Hover over the live subtitle text and click once; OmniSub saves that selector for the site (`Esc` cancels).
- **Reset Custom Box:** Appears whenever a custom selector is saved for the current domain — click to return to automatic detection.
- **Copy Debug Info:** Copies JSON diagnostics (settings, engine state, page status) to your clipboard for easy bug reports.

---

## 3. Supported Websites

- **Built-in dedicated adapters:** YouTube, Netflix, Amazon Prime Video (`primevideo.com` and regional `amazon.*` domains).
- **Automatic generic support:** Any website using standard HTML5 `<video>.textTracks` (e.g., Vimeo, Coursera, Udemy, news players).
- **Any other site with text captions:** Grant site access, open **Diagnostics → Pick Subtitle Box**, and click the subtitle text once.
- **Limitation:** OmniSub reads **text-based captions** (DOM / WebVTT / TimedText) for near-zero latency and full DRM compatibility. Videos with **burned-in / image-only subtitles** or **no English CC track** cannot be read by DOM capture.

---

## 4. Privacy & Permissions Explained

### Why does Safari say *"Webpage Contents and Browsing History"*?
OmniSub does **not** request the `history` permission and **never** collects, stores, or transmits browsing history.

Its manifest only requests:
- **`storage`** — saves your preferences (language, display mode, subtitle position, opacity) locally in the browser.
- **`activeTab`** — lets the popup communicate with the active video tab when you click the toolbar icon.
- **`offscreen`** — hosts Chrome's built-in on-device `Translator` API on the extension origin so downloaded packs are reused across sites.
- **`nativeMessaging`** *(Safari only)* — connects the Safari extension to Apple's on-device `Translation` framework inside `OmniSub.app`.

Safari groups any extension that reads/modifies webpage text on the active tab under the standard label **"Webpage Contents and Browsing History"**.

---

## 5. Troubleshooting

| Symptom | Fix |
|---|---|
| **`Refresh tab` / `Could not establish connection`** | Reloading an extension disconnects already-open tabs. Press `Cmd+R` (or `Ctrl+R`) on the video tab. |
| **OmniSub disappears after quitting Safari** | For unsigned dev builds, re-check **Safari → Settings → Developer → Allow Unsigned Extensions**, then re-enable **OmniSub** in **Settings → Extensions**. |
| **`Pack needed` in Safari** | Open **System Settings → General → Language & Region → Translation Languages** and download your target language. |
| **`Download needed` in Chrome** | Click the **Download Pack** button in the OmniSub popup once. |
| **No subtitles after switching movies (Prime / Netflix)** | Make sure **English CC** is still enabled (streaming players often reset CC per title). If **Reset Custom Box** appears under **Diagnostics**, click it so a stale selector doesn't override the built-in adapter. |
| **Duplicate subtitles showing** | Verify **Hide Original CC** is toggled ON in the popup and refresh the tab. |
| **Need to report an issue** | Pause on a subtitle, open **Diagnostics → Copy Debug Info**, and share the JSON output. |

---

## 6. Distributing Officially (Optional)

- **Direct macOS `.dmg` without the App Store:**
  Run `DEVELOPER_ID="Developer ID Application: Your Name (TEAMID)" ./scripts/build_dmg.sh` and notarize with `xcrun notarytool` — this removes Gatekeeper warnings and permanently eliminates **Allow Unsigned Extensions** in Safari.
- **Chrome Web Store:**
  Run `./scripts/package_chrome.sh` and upload `dist/omnisub-chrome.zip` in the Chrome Web Store Developer Dashboard (Safari-only `nativeMessaging` is stripped automatically).
- **Sharing via GitHub Releases:**
  Attach `dist/OmniSub.dmg`, `dist/omnisub-chrome.zip`, and link to this guide + `docs/install-guide.png`.
