<div align="center">
  <img src="../extension/icons/icon128.png" width="88" height="88" alt="OmniSub アイコン" />
  <h1>OmniSub</h1>
  <p><strong>動画配信サイト向けの高速・オンデバイス字幕翻訳</strong></p>
  <p>
    <img src="https://img.shields.io/badge/version-0.1.0-0284c7" alt="Version 0.1.0" />
    <img src="https://img.shields.io/badge/platform-Safari%20%7C%20Chrome%20%7C%20Edge-334155" alt="Safari, Chrome, Edge" />
    <img src="https://img.shields.io/badge/privacy-100%25%20on--device-16a34a" alt="100% On-Device" />
    <a href="../LICENSE"><img src="https://img.shields.io/badge/license-MIT-475569" alt="MIT License" /></a>
  </p>
  <p>
    <a href="https://github.com/edhyungilkim/omnisub/releases"><strong>Safari版ダウンロード (.dmg)</strong></a>
    &nbsp;•&nbsp;
    <a href="https://github.com/edhyungilkim/omnisub/releases"><strong>Chrome / Edge版ダウンロード (.zip)</strong></a>
  </p>
  <p>
    <a href="../README.md">English</a>
    &nbsp;·&nbsp;<a href="README.ko.md">한국어</a>
    &nbsp;·&nbsp;<strong>日本語</strong>
    &nbsp;·&nbsp;<a href="README.zh-CN.md">简体中文</a>
    &nbsp;·&nbsp;<a href="README.es.md">Español</a>
  </p>
</div>

<p align="center">
  <img src="install-guide.png" alt="OmniSub クイックセットアップ" width="100%" />
</p>

**YouTube**・**Netflix**・**Amazon Prime Video** および標準の Web 動画に対応。クラウド送信・アカウント・トラッキングは一切ありません。

---

## 主な機能

- **⚡ 超低遅延** — 字幕が表示された瞬間にローカルで翻訳。
- **🔒 プライバシー保護** — すべてお使いの端末内で処理されます。
- **🎬 見やすい字幕** — 2人の会話を自動で改行し、`[ため息]` や `♪ music ♪` などのタグを整理します。
- **🌏 多言語対応** — 日本語・韓国語・中国語（簡体字）・スペイン語。
- **🎛 かんたん設定** — 2言語表示／翻訳のみ、元字幕の非表示、サイズ・位置・透明度調整、動画上でのドラッグ移動。

---

## インストール

### Safari (Mac)
1. **アプリをインストール:** [Releases](https://github.com/edhyungilkim/omnisub/releases) から **`OmniSub.dmg`** をダウンロードし、**OmniSub** を **アプリケーション** フォルダへドラッグします。
2. **言語をダウンロード（初回のみ）:** **システム設定 → 一般 → 言語と地域 → 翻訳言語** で希望の言語（例：**日本語**）をダウンロードします。
   - *翻訳先の言語だけでOKです。macOSの「オンデバイスモード」をオンにする必要はありません。*

<p align="center">
  <img src="screenshot-language-settings.png" width="760" alt="macOS 翻訳言語のダウンロード方法" />
</p>

3. **OmniSub を起動:** アプリケーションフォルダから **OmniSub** を一度起動し、**Open Safari Extensions Settings** をクリックします。

<p align="center">
  <img src="screenshot-welcome.png" width="380" alt="OmniSub 起動画面" />
</p>

4. **Safari で有効化:** **OmniSub** にチェックを入れ、**すべてのWebサイトで常に許可…**（または対象サイトのみ）を選択します。

<p align="center">
  <img src="screenshot-safari-settings.png" width="760" alt="Safari 拡張機能の設定" />
</p>

<details>
<summary>未署名ビルドの初回設定メモ</summary>

- 「開発元を確認できません」と表示された場合は、アプリケーション内の **OmniSub** を右クリック → **開く** を一度選択してください。
- Safari の **設定 → 詳細 → Webデベロッパ向けの機能を表示** をオンにし、**設定 → 開発 → 署名されていない機能拡張を許可** にチェックを入れてください。（Safari を終了するとリセットされます。）

</details>

### Chrome / Edge
1. [Releases](https://github.com/edhyungilkim/omnisub/releases) から **`omnisub-chrome.zip`** をダウンロードして解凍します。
2. `chrome://extensions`（または `edge://extensions`）を開き、**デベロッパー モード** をオン → **パッケージ化されていない拡張機能を読み込む** で解凍したフォルダを選択します。
3. ツールバーの **OmniSub** アイコンをクリックし、表示されたら **Download Pack** を一度クリックします。

---

## 使い方

1. **YouTube**・**Netflix**・**Prime Video** で動画を再生します。
2. プレーヤーで **英語字幕（CC）** をオンにします。
3. 翻訳字幕が自動で表示されます。

<p align="center">
  <img src="screenshot-popup.png" width="280" alt="OmniSub ポップアップ" />
</p>

- **オン / オフ** — 翻訳を一時停止・再開。
- **Language** — 翻訳先の言語を選択。
- **Display** — **Dual**（英語＋翻訳）または **Translated Only**（翻訳のみ）。
- **Hide Original CC** — 元の英語字幕を隠して二重表示を防ぎます。
- **Settings** — **Size**（文字サイズ）・**Vertical / Horizontal**（位置）・**Opacity**（背景の透明度）・**Drag on Video**（ドラッグ移動）。

---

## よくある質問

<details>
<summary><strong>Safari に「Webページの内容と閲覧履歴」と表示されるのはなぜ？</strong></summary>

現在のタブのテキストを読むすべての拡張機能に対して Safari が表示する標準ラベルです。**OmniSub は閲覧履歴を収集・保存しません。**

</details>

<details>
<summary><strong>字幕が表示されません</strong></summary>

プレーヤーの **英語字幕（CC）** がオンになっているか確認し、`Cmd+R`（`Ctrl+R`）でページを再読み込みしてください。未対応サイトでは **Diagnostics → Pick Subtitle Box** で字幕エリアを一度クリックしてください。

</details>

<details>
<summary><strong>字幕が二重に表示されます</strong></summary>

ポップアップで **Hide Original CC** をオンにし、タブを再読み込みしてください。

</details>

---

<p align="center">
  <sub>詳細・開発者向け手順は <a href="USER_GUIDE.md">User Guide (English)</a> をご覧ください。</sub>
</p>
