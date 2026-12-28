// Shared configuration and language registry (cross-browser safe).
// Exposed on globalThis.LLT so content scripts, popup, background, and Node tests share one source of truth.
(function (root) {
  const LANGUAGES = [
    { code: 'ko', name: 'Korean', nativeName: '한국어', default: true },
    { code: 'ja', name: 'Japanese', nativeName: '日本語' },
    { code: 'zh-Hans', name: 'Chinese (Simplified)', nativeName: '简体中文' },
    { code: 'es', name: 'Spanish', nativeName: 'Español' },
  ];

  const DEFAULT_SETTINGS = {
    enabled: true,
    targetLanguage: 'ko',
    displayMode: 'dual', // 'dual' | 'translated'
    hideNativeCaptions: true,
    fontSize: 22,
    textColor: '#ffffff',
    sourceTextColor: '#e5e7eb',
    bgColor: '#0c0e12',
    bgOpacity: 78, // 0..100
    bottomOffsetPct: 10, // 2..85
    horizontalOffsetPct: 50, // 10..90 (50 = centered)
    enginePreference: 'auto', // 'auto' | 'apple-bridge' | 'browser-builtin'
    bridgeUrl: 'http://127.0.0.1:48231',
    customSelectors: {}, // { [hostname]: cssSelector }
  };

  const api = root.browser || root.chrome || null;

  function getLanguageMeta(code) {
    return LANGUAGES.find((l) => l.code === code) || LANGUAGES[0];
  }

  // Normalize Chrome's BCP-47 quirks vs Apple's identifiers when needed.
  function normalizeTargetForBrowser(code) {
    if (code === 'zh-Hans') return 'zh';
    return code;
  }

  function normalizeText(text) {
    return String(text || '')
      .replace(/\r?\n+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function getStorageApi() {
    if (api && api.storage && api.storage.local) {
      return api.storage.local;
    }
    return null;
  }

  async function loadSettings() {
    const storage = getStorageApi();
    if (!storage) return { ...DEFAULT_SETTINGS };
    const raw = await new Promise((resolve) => {
      try {
        const res = storage.get(DEFAULT_SETTINGS, (items) => resolve(items || {}));
        if (res && typeof res.then === 'function') res.then(resolve, () => resolve({}));
      } catch {
        resolve({});
      }
    });
    return {
      ...DEFAULT_SETTINGS,
      ...raw,
      customSelectors: { ...(raw.customSelectors || {}) },
    };
  }

  async function saveSettings(patch) {
    const storage = getStorageApi();
    if (!storage) return { ...DEFAULT_SETTINGS, ...patch };
    const current = await loadSettings();
    const next = {
      ...current,
      ...patch,
      customSelectors:
        patch && patch.customSelectors
          ? { ...current.customSelectors, ...patch.customSelectors }
          : current.customSelectors,
    };
    await new Promise((resolve) => {
      try {
        const res = storage.set(next, () => resolve());
        if (res && typeof res.then === 'function') res.then(resolve, resolve);
      } catch {
        resolve();
      }
    });
    return next;
  }

  function hexToRgba(hex, opacityPct) {
    const clean = String(hex || '#0c0e12').replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    const valid = /^[0-9a-fA-F]{6}$/.test(full) ? full : '0c0e12';
    const r = parseInt(valid.slice(0, 2), 16);
    const g = parseInt(valid.slice(2, 4), 16);
    const b = parseInt(valid.slice(4, 6), 16);
    const a = Math.max(0, Math.min(100, Number(opacityPct ?? 78))) / 100;
    return `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`;
  }

  const config = {
    LANGUAGES,
    DEFAULT_SETTINGS,
    getLanguageMeta,
    normalizeTargetForBrowser,
    normalizeText,
    hexToRgba,
    loadSettings,
    saveSettings,
    api,
  };

  root.LLT = root.LLT || {};
  root.LLT.config = config;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = config;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
