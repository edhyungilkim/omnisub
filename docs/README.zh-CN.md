<div align="center">
  <img src="../extension/icons/icon128.png" width="88" height="88" alt="OmniSub 图标" />
  <h1>OmniSub</h1>
  <p><strong>流媒体视频极速本地实时字幕翻译</strong></p>
  <p>
    <img src="https://img.shields.io/badge/version-0.1.0-0284c7" alt="Version 0.1.0" />
    <img src="https://img.shields.io/badge/platform-Safari%20%7C%20Chrome%20%7C%20Edge-334155" alt="Safari, Chrome, Edge" />
    <img src="https://img.shields.io/badge/privacy-100%25%20on--device-16a34a" alt="100% On-Device" />
    <a href="../LICENSE"><img src="https://img.shields.io/badge/license-MIT-475569" alt="MIT License" /></a>
  </p>
  <p>
    <a href="https://github.com/edhyungilkim/omnisub/releases"><strong>Safari 版下载 (.dmg)</strong></a>
    &nbsp;•&nbsp;
    <a href="https://github.com/edhyungilkim/omnisub/releases"><strong>Chrome / Edge 版下载 (.zip)</strong></a>
  </p>
  <p>
    <a href="../README.md">English</a>
    &nbsp;·&nbsp;<a href="README.ko.md">한국어</a>
    &nbsp;·&nbsp;<a href="README.ja.md">日本語</a>
    &nbsp;·&nbsp;<strong>简体中文</strong>
    &nbsp;·&nbsp;<a href="README.es.md">Español</a>
  </p>
</div>

<p align="center">
  <img src="install-guide.png" alt="OmniSub 快速安装指南" width="100%" />
</p>

支持 **YouTube**、**Netflix**、**Amazon Prime Video** 及标准网页视频播放器。无需云端、无需账号、零追踪。

---

## 核心特性

- **⚡ 极速响应** — 字幕出现即刻本地翻译，几乎无延迟。
- **🔒 完全私密** — 100% 在本机处理，不会上传任何数据。
- **🎬 智能断句** — 自动分行显示双人对话，并过滤 `[sighs]`、`♪ music ♪` 等标签。
- **🌏 多语言支持** — 简体中文、韩语、日语、西班牙语。
- **🎛 简洁控制** — 双语/仅译文切换、隐藏原字幕、字号/位置/透明度调节及画面拖拽定位。

---

## 安装步骤

### Safari (Mac)
1. **安装应用：** 从 [Releases](https://github.com/edhyungilkim/omnisub/releases) 下载 **`OmniSub.dmg`**，将 **OmniSub** 拖入 **应用程序 (Applications)** 文件夹。
2. **下载语言包（仅需一次）：** 前往 **系统设置 → 通用 → 语言与地区 → 翻译语言**，下载目标语言（如 **简体中文**）。
   - *只需下载你要翻译成的语言；无需开启 macOS 的“设备端模式”。*

<p align="center">
  <img src="screenshot-language-settings.png" width="760" alt="macOS 下载翻译语言步骤" />
</p>

3. **启动 OmniSub：** 打开一次 **OmniSub**，然后点击 **Open Safari Extensions Settings**。

<p align="center">
  <img src="screenshot-welcome.png" width="380" alt="OmniSub 启动界面" />
</p>

4. **在 Safari 中启用：** 勾选 **OmniSub**，并点击 **始终在每个网站上允许…**（或仅选择常用视频网站）。

<p align="center">
  <img src="screenshot-safari-settings.png" width="760" alt="Safari 扩展设置说明" />
</p>

<details>
<summary>未签名版本首次运行提示</summary>

- 若 macOS 提示“无法验证开发者”，在应用程序中右键点击 **OmniSub** → **打开** 即可。
- 在 Safari 中开启 **设置 → 高级 → 显示网页开发者功能**，再勾选 **设置 → 开发者 → 允许未签名的扩展**。（退出 Safari 后需重新勾选。）

</details>

### Chrome / Edge
1. 从 [Releases](https://github.com/edhyungilkim/omnisub/releases) 下载 **`omnisub-chrome.zip`** 并解压。
2. 打开 `chrome://extensions`（或 `edge://extensions`）→ 开启 **开发者模式** → **加载已解压的扩展程序** → 选择解压后的文件夹。
3. 点击工具栏中的 **OmniSub** 图标，按提示点击一次 **Download Pack**。

---

## 使用方法

1. 在 **YouTube**、**Netflix** 或 **Prime Video** 播放视频。
2. 在播放器中开启 **英文字幕 (CC)**。
3. 翻译字幕将自动显示在画面上。

<p align="center">
  <img src="screenshot-popup.png" width="280" alt="OmniSub 弹窗界面" />
</p>

- **开关** — 随时暂停或恢复翻译。
- **Language** — 选择目标语言。
- **Display** — **Dual**（英文字幕 + 译文）或 **Translated Only**（仅译文）。
- **Hide Original CC** — 隐藏播放器原字幕，避免重复显示。
- **Settings** — **Size**（字号）、**Vertical / Horizontal**（位置）、**Opacity**（背景透明度）、**Drag on Video**（拖拽定位）。

---

## 常见问题

<details>
<summary><strong>为什么 Safari 会提示“网页内容和浏览历史记录”？</strong></summary>

这是 Safari 对所有读取当前页面文字的扩展显示的标准提示。**OmniSub 不会读取、收集或存储你的浏览历史记录。**

</details>

<details>
<summary><strong>没有显示字幕</strong></summary>

请确认播放器已开启 **英文字幕 (CC)**，并按 `Cmd+R`（`Ctrl+R`）刷新页面。其他网站可在 **Diagnostics → Pick Subtitle Box** 中点击一次字幕区域。

</details>

<details>
<summary><strong>出现两份重复字幕</strong></summary>

在弹窗中开启 **Hide Original CC**，然后刷新视频页面。

</details>

---

<p align="center">
  <sub>更多细节与构建说明请参阅 <a href="USER_GUIDE.md">User Guide (English)</a>。</sub>
</p>
