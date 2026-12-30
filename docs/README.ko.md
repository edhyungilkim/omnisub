<div align="center">
  <img src="../extension/icons/icon128.png" width="88" height="88" alt="OmniSub 아이콘" />
  <h1>OmniSub</h1>
  <p><strong>스트리밍 영상용 초고속 온디바이스 실시간 자막 번역기</strong></p>
  <p>
    <img src="https://img.shields.io/badge/version-0.1.0-0284c7" alt="Version 0.1.0" />
    <img src="https://img.shields.io/badge/platform-Safari%20%7C%20Chrome%20%7C%20Edge-334155" alt="Safari, Chrome, Edge" />
    <img src="https://img.shields.io/badge/privacy-100%25%20on--device-16a34a" alt="100% On-Device" />
    <a href="../LICENSE"><img src="https://img.shields.io/badge/license-MIT-475569" alt="MIT License" /></a>
  </p>
  <p>
    <a href="https://github.com/edhyungilkim/omnisub/releases"><strong>Safari용 다운로드 (.dmg)</strong></a>
    &nbsp;•&nbsp;
    <a href="https://github.com/edhyungilkim/omnisub/releases"><strong>Chrome / Edge용 다운로드 (.zip)</strong></a>
  </p>
  <p>
    <a href="../README.md">English</a>
    &nbsp;·&nbsp;<strong>한국어</strong>
    &nbsp;·&nbsp;<a href="README.ja.md">日本語</a>
    &nbsp;·&nbsp;<a href="README.zh-CN.md">简体中文</a>
    &nbsp;·&nbsp;<a href="README.es.md">Español</a>
  </p>
</div>

<p align="center">
  <img src="install-guide.png" alt="OmniSub 빠른 설치 가이드" width="100%" />
</p>

**YouTube**, **Netflix**, **Amazon Prime Video** 및 일반 웹 비디오에서 작동합니다. 클라우드 전송, 계정, 추적 없음.

---

## 주요 기능

- **⚡ 초고속** — 자막이 나오는 즉시 로컬에서 번역되어 지연이 거의 없습니다.
- **🔒 완벽한 개인정보 보호** — 모든 번역이 내 기기 안에서만 처리됩니다.
- **🎬 깔끔한 대사 정리** — 두 사람 대화를 줄별로 나누고 `[한숨]`, `♪ 음악 ♪` 같은 불필요한 태그를 정리합니다.
- **🌏 다국어 지원** — 한국어, 일본어, 중국어(간체), 스페인어 지원.
- **🎛 간편한 설정** — 이중/번역만 보기, 원본 자막 숨기기, 크기·위치·투명도 버튼 및 영상 위 직접 드래그.

---

## 설치 방법

### Safari (Mac)
1. **앱 설치:** [Releases](https://github.com/edhyungilkim/omnisub/releases)에서 **`OmniSub.dmg`**를 받아 열고, **OmniSub**을 **응용 프로그램(Applications)** 폴더로 끌어다 놓습니다.
2. **번역 언어 다운로드 (최초 1회):** **시스템 설정 → 일반 → 언어 및 지역 → 번역 언어**에서 원하는 언어(예: **한국어**)를 다운로드합니다.
   - *번역할 언어만 받으면 되며, macOS의 **"온디바이스 모드"**는 켤 필요 없습니다.*

<p align="center">
  <img src="screenshot-language-settings.png" width="760" alt="macOS 번역 언어 다운로드 방법" />
</p>

3. **OmniSub 실행:** 응용 프로그램 폴더에서 **OmniSub**을 한 번 열고 **Open Safari Extensions Settings** 버튼을 클릭합니다.

<p align="center">
  <img src="screenshot-welcome.png" width="380" alt="OmniSub macOS 시작 화면" />
</p>

4. **Safari에서 켜기:** **OmniSub**을 체크해 켜고 **모든 웹사이트에서 항상 허용…**(또는 YouTube, Netflix, Prime Video만 선택)을 클릭합니다.

<p align="center">
  <img src="screenshot-safari-settings.png" width="760" alt="Safari 확장 프로그램 설정 방법" />
</p>

<details>
<summary>미서명 빌드 최초 실행 안내</summary>

- macOS에서 "확인되지 않은 개발자" 경고가 뜨면 응용 프로그램 폴더의 **OmniSub**을 우클릭 → **열기**를 한 번 선택하세요.
- Safari에서 **설정 → 고급 → 웹 개발자를 위한 기능 보기**를 켠 뒤, **설정 → 개발자용 → 서명되지 않은 확장 프로그램 허용**을 체크하세요. *(Safari를 종료하면 이 옵션이 초기화됩니다.)*

</details>

### Chrome / Edge
1. [Releases](https://github.com/edhyungilkim/omnisub/releases)에서 **`omnisub-chrome.zip`**을 받아 압축을 풉니다.
2. `chrome://extensions` (또는 `edge://extensions`)를 열고 **개발자 모드**를 켠 뒤 **압축해제된 확장 프로그램을 로드**하여 압축을 푼 폴더를 선택합니다.
3. 툴바의 **OmniSub** 아이콘을 클릭하고 안내가 뜨면 **Download Pack**을 한 번 클릭합니다.

---

## 사용 방법

1. **YouTube**, **Netflix**, **Prime Video**에서 영상을 재생합니다.
2. 플레이어에서 **영어 자막(CC)**을 켭니다.
3. 번역된 자막이 자동으로 표시됩니다.

### 팝업 설정 안내
<p align="center">
  <img src="screenshot-popup.png" width="280" alt="OmniSub 확장 프로그램 팝업" />
</p>

- **켜기 / 끄기 스위치** — 실시간 번역을 즉시 켜거나 일시정지합니다.
- **Language** — 한국어, 일본어, 중국어(간체), 스페인어 중 선택합니다.
- **Display** — **Dual**(영어 + 번역) 또는 **Translated Only**(번역만) 중 선택합니다.
- **Hide Original CC** — 원본 영어 자막을 숨겨 자막이 두 번 보이지 않게 합니다.
- **Settings** — **Size**(크기), **Vertical/Horizontal**(위치), **Opacity**(배경 투명도 `0% / 50% / 80% / 100%`), **Drag on Video**(영상 위에서 직접 드래그).

---

## 자주 묻는 질문 (FAQ)

<details>
<summary><strong>Safari에서 "웹페이지 콘텐츠 및 방문 기록" 권한이 왜 표시되나요?</strong></summary>

Safari는 현재 페이지의 텍스트를 읽는 모든 확장 프로그램에 이 표준 문구를 표시합니다. **OmniSub은 방문 기록을 수집하거나 저장하지 않습니다.** 모든 번역은 기기 내부에서만 처리됩니다.

</details>

<details>
<summary><strong>자막이 보이지 않아요</strong></summary>

1. 영상 플레이어에서 **영어 자막(CC)**이 켜져 있는지 확인하세요(영화를 바꾸면 꺼지는 경우가 있습니다).
2. `Cmd+R`(`Ctrl+R`)로 영상 탭을 새로고침하세요.
3. 목록에 없는 사이트라면 **Diagnostics → Pick Subtitle Box**를 눌러 자막 영역을 한 번 클릭하세요.

</details>

<details>
<summary><strong>자막이 두 번 겹쳐 보여요</strong></summary>

OmniSub 팝업에서 **Hide Original CC**를 켜고 탭을 새로고침하세요.

</details>

<details>
<summary><strong>Prime Video / Netflix에서 영화를 바꾼 뒤 작동하지 않아요</strong></summary>

**영어 자막(CC)**이 켜져 있는지 확인하고, **Diagnostics**에 **Reset Custom Box** 버튼이 보이면 클릭하세요.

</details>

<details>
<summary><strong>Safari를 닫았다 열었더니 OmniSub이 사라졌어요</strong></summary>

미서명 빌드의 경우 **Safari → 설정 → 개발자용 → 서명되지 않은 확장 프로그램 허용**을 다시 체크한 뒤 **설정 → 확장 프로그램**에서 **OmniSub**을 켜세요.

</details>

---

<p align="center">
  <sub>자세한 내용 및 개발자 빌드는 <a href="USER_GUIDE.md">User Guide (English)</a>를 참고하세요.</sub>
</p>
