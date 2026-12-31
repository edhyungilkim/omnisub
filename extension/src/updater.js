// Lightweight GitHub Releases update checker (zero dependencies, zero user git setup).
// Fetches the public releases/latest JSON endpoint, caches for 24h, and never throws.
(function (root) {
  const RELEASES_API_URL = 'https://api.github.com/repos/edhyungilkim/omnisub/releases/latest';
  const RELEASES_PAGE_URL = 'https://github.com/edhyungilkim/omnisub/releases/latest';
  const STORAGE_KEY = 'lltUpdateState';
  const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

  function parseVersionParts(version) {
    const cleaned = String(version || '')
      .trim()
      .replace(/^v/i, '')
      .split('-')[0];
    if (!cleaned) return [];
    return cleaned.split('.').map((p) => {
      const n = parseInt(p, 10);
      return Number.isFinite(n) && n >= 0 ? n : 0;
    });
  }

  // Returns 1 if a > b, -1 if a < b, 0 if equal.
  function compareVersions(a, b) {
    const pa = parseVersionParts(a);
    const pb = parseVersionParts(b);
    const len = Math.max(pa.length, pb.length);
    for (let i = 0; i < len; i += 1) {
      const av = pa[i] || 0;
      const bv = pb[i] || 0;
      if (av > bv) return 1;
      if (av < bv) return -1;
    }
    return 0;
  }

  function isSafeGithubUrl(url) {
    try {
      const u = new URL(String(url || ''));
      return u.protocol === 'https:' && u.hostname === 'github.com' && u.pathname.startsWith('/edhyungilkim/omnisub');
    } catch {
      return false;
    }
  }

  function normalizeRelease(data, currentVersion) {
    if (!data || typeof data !== 'object' || !data.tag_name) return null;
    const latestVersion = String(data.tag_name).trim().replace(/^v/i, '');
    const assets = Array.isArray(data.assets) ? data.assets : [];
    const dmgAsset = assets.find((a) => a && typeof a.name === 'string' && a.name.toLowerCase().endsWith('.dmg'));
    const zipAsset = assets.find((a) => a && typeof a.name === 'string' && a.name.toLowerCase().endsWith('.zip'));
    const releaseUrl = isSafeGithubUrl(data.html_url) ? data.html_url : RELEASES_PAGE_URL;
    const dmgUrl = dmgAsset && isSafeGithubUrl(dmgAsset.browser_download_url) ? dmgAsset.browser_download_url : releaseUrl;
    const chromeZipUrl = zipAsset && isSafeGithubUrl(zipAsset.browser_download_url) ? zipAsset.browser_download_url : releaseUrl;
    return {
      latestVersion,
      title: String(data.name || `OmniSub v${latestVersion}`).trim(),
      notes: String(data.body || '').trim(),
      releaseUrl,
      dmgUrl,
      chromeZipUrl,
      hasUpdate: compareVersions(latestVersion, currentVersion) > 0,
    };
  }

  // Parses release markdown notes into safe structured lines (no raw HTML).
  function parseNotesLines(markdown) {
    const out = [];
    const lines = String(markdown || '').replace(/\r\n?/g, '\n').split('\n');
    for (const raw of lines) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      if (/^#{1,4}\s+/.test(trimmed)) {
        const text = trimmed.replace(/^#{1,4}\s+/, '').replace(/\*\*/g, '').replace(/`/g, '').trim();
        if (text) out.push({ kind: 'heading', text });
      } else if (/^[-*•]\s+/.test(trimmed)) {
        const text = trimmed.replace(/^[-*•]\s+/, '').replace(/\*\*/g, '').replace(/`/g, '').trim();
        if (text) out.push({ kind: 'bullet', text });
      } else {
        const text = trimmed.replace(/\*\*/g, '').replace(/`/g, '').trim();
        if (text) out.push({ kind: 'text', text });
      }
    }
    return out;
  }

  function getStorage() {
    const cfg = root.LLT && root.LLT.config;
    const api = cfg ? cfg.api : (root.browser || root.chrome || null);
    return api && api.storage && api.storage.local ? api.storage.local : null;
  }

  function readState() {
    const storage = getStorage();
    if (!storage) return Promise.resolve({});
    return new Promise((resolve) => {
      try {
        const res = storage.get({ [STORAGE_KEY]: {} }, (items) => {
          resolve((items && items[STORAGE_KEY]) || {});
        });
        if (res && typeof res.then === 'function') {
          res.then((items) => resolve((items && items[STORAGE_KEY]) || {}), () => resolve({}));
        }
      } catch {
        resolve({});
      }
    });
  }

  function writeState(next) {
    const storage = getStorage();
    if (!storage) return Promise.resolve();
    return new Promise((resolve) => {
      try {
        const res = storage.set({ [STORAGE_KEY]: next }, () => resolve());
        if (res && typeof res.then === 'function') res.then(resolve, resolve);
      } catch {
        resolve();
      }
    });
  }

  function buildResult(info, currentVersion, skippedVersion, isSafari, extra = {}) {
    if (!info) {
      return { ok: false, hasUpdate: false, skipped: false, currentVersion, ...extra };
    }
    const hasUpdate = compareVersions(info.latestVersion, currentVersion) > 0;
    const skipped = hasUpdate && skippedVersion === info.latestVersion;
    const downloadUrl = isSafari ? info.dmgUrl : info.chromeZipUrl;
    return {
      ok: true,
      hasUpdate,
      skipped,
      currentVersion,
      latestVersion: info.latestVersion,
      title: info.title,
      notes: info.notes,
      releaseUrl: info.releaseUrl || RELEASES_PAGE_URL,
      downloadUrl: downloadUrl || info.releaseUrl || RELEASES_PAGE_URL,
      ...extra,
    };
  }

  async function checkForUpdates({ currentVersion, force = false, isSafari = false, fetchImpl = null } = {}) {
    const state = await readState();
    const skippedVersion = state.skippedVersion || '';
    const now = Date.now();
    const cacheFresh = state.checkedAt && now - state.checkedAt < CACHE_TTL_MS && state.release;

    if (!force && cacheFresh) {
      return buildResult(state.release, currentVersion, skippedVersion, isSafari, { cached: true });
    }

    const doFetch = fetchImpl || (typeof fetch === 'function' ? fetch : null);
    if (!doFetch) {
      return buildResult(state.release || null, currentVersion, skippedVersion, isSafari, { error: 'Fetch unavailable' });
    }

    try {
      const resp = await doFetch(RELEASES_API_URL, {
        headers: { Accept: 'application/vnd.github+json' },
        cache: 'no-store',
      });
      if (!resp || !resp.ok) {
        return buildResult(state.release || null, currentVersion, skippedVersion, isSafari, {
          error: `HTTP ${resp ? resp.status : 'error'}`,
        });
      }
      const data = await resp.json();
      const release = normalizeRelease(data, currentVersion);
      if (!release) {
        return buildResult(null, currentVersion, skippedVersion, isSafari, { error: 'No release found' });
      }
      await writeState({
        checkedAt: now,
        skippedVersion: release.latestVersion === skippedVersion ? skippedVersion : '',
        release,
      });
      return buildResult(release, currentVersion, release.latestVersion === skippedVersion ? skippedVersion : '', isSafari, {
        cached: false,
      });
    } catch (err) {
      return buildResult(state.release || null, currentVersion, skippedVersion, isSafari, {
        error: String(err && err.message ? err.message : err),
      });
    }
  }

  async function skipVersion(version) {
    const state = await readState();
    await writeState({ ...state, skippedVersion: String(version || '').replace(/^v/i, '') });
  }

  const updater = {
    RELEASES_API_URL,
    RELEASES_PAGE_URL,
    CACHE_TTL_MS,
    compareVersions,
    isSafeGithubUrl,
    normalizeRelease,
    parseNotesLines,
    checkForUpdates,
    skipVersion,
  };

  root.LLT = root.LLT || {};
  root.LLT.updater = updater;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = updater;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
