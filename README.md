<div align="center">
  <img src="extension/icons/icon128.png" width="88" height="88" alt="OmniSub icon" />
  <h1>OmniSub</h1>
  <p><strong>Instant, private live subtitle translation for streaming video.</strong></p>
  <p>
    <img src="https://img.shields.io/badge/version-1.0.0-0284c7" alt="Version 1.0.0" />
    <img src="https://img.shields.io/badge/platform-Safari%20%7C%20Chrome%20%7C%20Edge-334155" alt="Safari, Chrome, Edge" />
    <img src="https://img.shields.io/badge/privacy-100%25%20on--device-16a34a" alt="100% On-Device" />
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-475569" alt="MIT License" /></a>
  </p>
  <p>
    <a href="https://github.com/edhyungilkim/omnisub/releases"><strong>Download for Safari (.dmg)</strong></a>
    &nbsp;•&nbsp;
    <a href="https://github.com/edhyungilkim/omnisub/releases"><strong>Download for Chrome / Edge (.zip)</strong></a>
  </p>
  <p>
    <strong>English</strong>
    &nbsp;·&nbsp;<a href="docs/README.ko.md">한국어</a>
    &nbsp;·&nbsp;<a href="docs/README.ja.md">日本語</a>
    &nbsp;·&nbsp;<a href="docs/README.zh-CN.md">简体中文</a>
    &nbsp;·&nbsp;<a href="docs/README.es.md">Español</a>
  </p>
</div>

<p align="center">
  <img src="docs/install-guide.png" alt="OmniSub Quick Setup" width="100%" />
</p>

Works on **YouTube**, **Netflix**, **Amazon Prime Video**, and standard web video players. No cloud, no accounts, no tracking.

---

## Features

- **⚡ Instant** — Appears right as each caption plays, with zero cloud lag.
- **🔒 Private** — Runs 100% on your device; nothing is uploaded.
- **🎬 Clean Dialogue** — Keeps two-speaker lines separated and removes distracting `[sighs]` / `♪ music ♪` tags.
- **🌏 Multi-Language** — Korean, Japanese, Simplified Chinese, and Spanish.
- **🎛 Effortless Controls** — Dual or translated-only view, hide original CC, resize, opacity pills, and drag anywhere on the video.

---

## Install

### Safari (Mac)
1. **Install the app:** Download **`OmniSub.dmg`** from [Releases](https://github.com/edhyungilkim/omnisub/releases) and drag **OmniSub** into **Applications**.
2. **Download your language (one-time):** Open **System Settings → General → Language & Region → Translation Languages** and download the language you want (e.g. **Korean**).
   - *You only need the language you translate into — you do **not** need to turn on macOS's "On-Device Mode".*

<p align="center">
  <img src="docs/screenshot-language-settings.png" width="760" alt="Download Translation Language in macOS System Settings" />
</p>

3. **Launch OmniSub:** Open **OmniSub** from **Applications** once, then click **Open Safari Extensions Settings**.

<p align="center">
  <img src="docs/screenshot-welcome.png" width="380" alt="OmniSub macOS Welcome Screen" />
</p>

4. **Turn it on in Safari:** Check **OmniSub** ON and click **Always Allow on Every Website…** (or pick YouTube, Netflix, and Prime Video).

<p align="center">
  <img src="docs/screenshot-safari-settings.png" width="760" alt="Enable OmniSub in Safari Settings" />
</p>

<details>
<summary>First-time note for unsigned builds</summary>

- If macOS warns about an unidentified developer, right-click **OmniSub** in Applications → **Open** once.
- In Safari, turn on **Settings → Advanced → Show features for web developers**, then check **Settings → Developer → Allow Unsigned Extensions**. *(Safari resets this box when you quit Safari.)*

</details>

### Chrome / Edge
1. Download **`omnisub-chrome.zip`** from [Releases](https://github.com/edhyungilkim/omnisub/releases) and unzip it.
2. Open `chrome://extensions` (or `edge://extensions`) → turn on **Developer mode** → **Load unpacked** → pick the unzipped folder.
3. Click the **OmniSub** toolbar icon and click **Download Pack** once if prompted.

---

## How to Use

1. Play a video on **YouTube**, **Netflix**, or **Prime Video**.
2. Turn on **English captions (CC)** in the player.
3. Watch — translated subtitles appear automatically.

### Popup Controls
<p align="center">
  <img src="docs/screenshot-popup.png" width="280" alt="OmniSub Extension Popup" />
</p>

- **On / Off** — Pause or resume translation.
- **Language** — Switch between Korean, Japanese, Chinese, and Spanish.
- **Display** — **Dual** (English + translated) or **Translated Only**.
- **Hide Original CC** — Hides the player's English captions to prevent duplicates.
- **Settings** — `− / +` buttons for **Size**, **Vertical**, **Horizontal**, one-click **Opacity** (`0% / 50% / 80% / 100%`), and **Drag on Video**.

---

## FAQ

<details>
<summary><strong>Why does Safari say "Webpage Contents and Browsing History"?</strong></summary>

Safari displays that standard label for every extension that reads text on the current webpage. **OmniSub does not collect, read, or store your browsing history.** All translation stays on your computer.

</details>

<details>
<summary><strong>No subtitles are showing up</strong></summary>

1. Make sure **English CC** is turned on in the video player (some titles reset CC to Off).
2. Press `Cmd+R` (`Ctrl+R`) to refresh the video tab.
3. On an unlisted video site, open **Diagnostics → Pick Subtitle Box** and click the subtitle text once.

</details>

<details>
<summary><strong>I see duplicate subtitles</strong></summary>

Toggle **Hide Original CC** ON in the OmniSub popup, then refresh the video tab.

</details>

<details>
<summary><strong>Prime Video / Netflix stopped working after switching movies</strong></summary>

Check that **English CC** is still on, then open **Diagnostics** in the popup and click **Reset Custom Box** if visible.

</details>

<details>
<summary><strong>OmniSub disappeared after I closed Safari</strong></summary>

For unsigned builds, re-check **Safari → Settings → Developer → Allow Unsigned Extensions**, then enable **OmniSub** again in **Settings → Extensions**.

</details>

---

<p align="center">
  <sub>Need full documentation or build-from-source instructions? See the <a href="docs/USER_GUIDE.md">User Guide</a>.</sub>
</p>
