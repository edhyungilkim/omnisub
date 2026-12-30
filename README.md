# OmniSub

![OmniSub — Quick Setup](docs/install-guide.png)

Watch **YouTube, Netflix, Amazon Prime Video**, and other video sites with **instant translated subtitles** — right on your device.

- **100% private:** Everything translates locally on your computer. Nothing is uploaded or tracked.
- **Fast & natural:** Subtitles appear instantly and keep dialogue clean (even when two people speak at once).
- **Languages included:** Korean, Japanese, Simplified Chinese, and Spanish.

---

## Install

### Safari (Mac)
1. Download **`OmniSub.dmg`** from the [**Releases**](../../releases) page, open it, and drag **OmniSub** into your **Applications** folder.
2. Open **System Settings → General → Language & Region → Translation Languages** and download the language you want (for example, **Korean**).
3. Open **OmniSub** from Applications once.
   - *If macOS asks about an unidentified developer:* right-click **OmniSub** → **Open** once.
4. Turn it on in Safari:
   - Open **Safari → Settings → Extensions**, check **OmniSub**, and click **Always Allow on Every Website…** (or pick YouTube, Netflix, and Prime Video).
   - *Note for current unsigned builds:* first check **Safari → Settings → Advanced → Show features for web developers**, then **Safari → Settings → Developer → Allow Unsigned Extensions**. (Safari resets that checkbox after you quit Safari.)

### Chrome / Edge
1. Download **`omnisub-chrome.zip`** from the [**Releases**](../../releases) page and unzip it.
2. Go to `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode** (top-right).
3. Click **Load unpacked** and choose the unzipped folder.
4. Open a video, click the **OmniSub** icon in your toolbar, and click **Download Pack** once if prompted.

---

## How to Use

1. Play any video on **YouTube**, **Netflix**, or **Amazon Prime Video**.
2. Turn on **English captions (CC)** in the video player.
3. Click the **OmniSub** icon in your browser toolbar to check that it says **Ready ✓**.

That's it — translated subtitles appear automatically on the video.

---

## Settings & Controls

Click the **OmniSub** icon in your toolbar anytime while watching:

| Control | What it does |
|---|---|
| **On / Off switch** | Pause or resume live translation instantly. |
| **Language** | Pick your subtitle language (Korean, Japanese, Chinese, or Spanish). |
| **Display** | Choose **Dual** (English + translated) or **Translated Only**. |
| **Hide Original CC** | Hides the player's built-in English subtitles so you don't see duplicates. |

Open **Settings** inside the popup to adjust how subtitles look:

- **Size (`− / +`):** Make text bigger or smaller.
- **Vertical / Horizontal (`− / +`):** Move subtitles up, down, left, or right.
- **Opacity (`0% / 50% / 80% / 100%`):** Adjust the dark box behind subtitles (`0%` removes the box and adds a clean dark outline).
- **Drag on Video:** Drag the subtitle box anywhere right on the video — double-click the box when done.
- **Reset Pos:** Snap subtitles back to bottom-center.

### Using OmniSub on Other Video Sites
Many video sites work automatically. If a site doesn't show translations:
1. Open the **OmniSub** popup → **Diagnostics** → click **Pick Subtitle Box**.
2. Click the subtitle text on the video once — OmniSub remembers it for that site.

---

## Quick Fixes

- **No subtitles showing:** Make sure **English CC** is turned on in the video player (some sites reset captions when you switch movies).
- **"Refresh tab" message:** Press `Cmd+R` (Mac) or `Ctrl+R` (Windows) on the video tab after installing or updating.
- **Double subtitles:** Turn **Hide Original CC** **ON** in the OmniSub popup and refresh the tab.
- **OmniSub disappeared after closing Safari:** Re-check **Safari → Settings → Developer → Allow Unsigned Extensions**, then check **OmniSub** under **Settings → Extensions**.
- **Prime Video or Netflix stopped translating after changing movies:** Open **Diagnostics** and click **Reset Custom Box** if that button is shown.

---

## Privacy

OmniSub runs **100% on your device**:
- Subtitle text never leaves your computer.
- No accounts, no subscriptions, and no browsing history collected.
- *(Safari shows a standard permission label mentioning "Webpage Contents and Browsing History" for any extension that reads captions on the current video tab — OmniSub does not read or store your history.)*

---

*Want more details or developer setup instructions? See the [User Guide](docs/USER_GUIDE.md).*
