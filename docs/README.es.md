<div align="center">
  <img src="../extension/icons/icon128.png" width="88" height="88" alt="Icono de OmniSub" />
  <h1>OmniSub</h1>
  <p><strong>Traducción instantánea y privada de subtítulos en vivo para streaming.</strong></p>
  <p>
    <img src="https://img.shields.io/badge/version-1.0.0-0284c7" alt="Version 1.0.0" />
    <img src="https://img.shields.io/badge/platform-Safari%20%7C%20Chrome%20%7C%20Edge-334155" alt="Safari, Chrome, Edge" />
    <img src="https://img.shields.io/badge/privacy-100%25%20on--device-16a34a" alt="100% On-Device" />
    <a href="../LICENSE"><img src="https://img.shields.io/badge/license-MIT-475569" alt="MIT License" /></a>
  </p>
  <p>
    <a href="https://github.com/edhyungilkim/omnisub/releases"><strong>Descargar para Safari (.dmg)</strong></a>
    &nbsp;•&nbsp;
    <a href="https://github.com/edhyungilkim/omnisub/releases"><strong>Descargar para Chrome / Edge (.zip)</strong></a>
  </p>
  <p>
    <a href="../README.md">English</a>
    &nbsp;·&nbsp;<a href="README.ko.md">한국어</a>
    &nbsp;·&nbsp;<a href="README.ja.md">日本語</a>
    &nbsp;·&nbsp;<a href="README.zh-CN.md">简体中文</a>
    &nbsp;·&nbsp;<strong>Español</strong>
  </p>
</div>

<p align="center">
  <img src="install-guide.png" alt="Guía rápida de OmniSub" width="100%" />
</p>

Funciona en **YouTube**, **Netflix**, **Amazon Prime Video** y reproductores web estándar. Sin nube, sin cuentas y sin rastreo.

---

## Características

- **⚡ Instantáneo** — Traduce al instante de forma local sin latencia en la nube.
- **🔒 Privado** — 100% en tu dispositivo; no se envía ningún dato.
- **🎬 Diálogo limpio** — Separa líneas de dos hablantes y omite etiquetas como `[sighs]` o `♪ music ♪`.
- **🌏 Varios idiomas** — Español, coreano, japonés y chino simplificado.
- **🎛 Controles simples** — Modo dual o solo traducción, ocultar subtítulos originales, tamaño, opacidad y arrastrar en el video.

---

## Instalación

### Safari (Mac)
1. **Instala la app:** Descarga **`OmniSub.dmg`** desde [Releases](https://github.com/edhyungilkim/omnisub/releases) y arrastra **OmniSub** a **Aplicaciones**.
2. **Descarga tu idioma (solo una vez):** Abre **Ajustes del Sistema → General → Idioma y región → Idiomas de traducción** y descarga tu idioma (p. ej. **Español**).
   - *Solo necesitas el idioma al que traduces; no hace falta activar el "Modo en el dispositivo" de macOS.*

<p align="center">
  <img src="screenshot-language-settings.png" width="760" alt="Descargar idioma de traducción en macOS" />
</p>

3. **Abre OmniSub:** Lanza **OmniSub** desde **Aplicaciones** una vez y haz clic en **Open Safari Extensions Settings**.

<p align="center">
  <img src="screenshot-welcome.png" width="380" alt="Pantalla inicial de OmniSub" />
</p>

4. **Actívala en Safari:** Marca **OmniSub** y selecciona **Permitir siempre en todos los sitios web…** (o elige tus sitios de video).

<p align="center">
  <img src="screenshot-safari-settings.png" width="760" alt="Configuración de extensión en Safari" />
</p>

<details>
<summary>Nota para versiones sin firma</summary>

- Si macOS muestra un aviso de desarrollador no identificado, haz clic derecho en **OmniSub** → **Abrir** una vez.
- En Safari, activa **Ajustes → Avanzado → Mostrar funciones para desarrolladores web** y marca **Ajustes → Desarrollador → Permitir extensiones sin firmar**. *(Safari desactiva esta casilla al cerrarse.)*

</details>

### Chrome / Edge
1. Descarga **`omnisub-chrome.zip`** desde [Releases](https://github.com/edhyungilkim/omnisub/releases) y descomprímelo.
2. Abre `chrome://extensions` (o `edge://extensions`) → activa **Modo de desarrollador** → **Cargar descomprimida** → elige la carpeta.
3. Haz clic en el ícono de **OmniSub** y pulsa **Download Pack** una vez si se solicita.

---

## Cómo usar

1. Reproduce un video en **YouTube**, **Netflix** o **Prime Video**.
2. Activa los **subtítulos en inglés (CC)** en el reproductor.
3. Los subtítulos traducidos aparecerán automáticamente.

<p align="center">
  <img src="screenshot-popup.png" width="280" alt="Ventana emergente de OmniSub" />
</p>

- **Encender / Apagar** — Pausa o reanuda la traducción.
- **Language** — Elige el idioma de destino.
- **Display** — **Dual** (inglés + traducción) o **Translated Only** (solo traducción).
- **Hide Original CC** — Oculta los subtítulos originales para evitar duplicados.
- **Settings** — **Size** (tamaño), **Vertical / Horizontal** (posición), **Opacity** (transparencia) y **Drag on Video**.

---

## Preguntas frecuentes

<details>
<summary><strong>¿Por qué Safari menciona "Contenido de la página web e historial de navegación"?</strong></summary>

Es el aviso estándar de Safari para cualquier extensión que lea texto en la pestaña actual. **OmniSub no lee ni almacena tu historial de navegación.**

</details>

<details>
<summary><strong>No aparecen subtítulos</strong></summary>

Comprueba que **English CC** esté activado en el reproductor y pulsa `Cmd+R` (`Ctrl+R`) para recargar la pestaña. En otros sitios, usa **Diagnostics → Pick Subtitle Box**.

</details>

<details>
<summary><strong>Veo subtítulos duplicados</strong></summary>

Activa **Hide Original CC** en OmniSub y recarga la pestaña.

</details>

---

<p align="center">
  <sub>Para más detalles o compilación desde el código fuente, consulta la <a href="USER_GUIDE.md">User Guide (English)</a>.</sub>
</p>
