// Background service worker (Manifest V3, cross-browser compatible).
// Routes translation requests through the fastest available local engine:
//   1. Safari Native Messaging (when wrapped inside the Xcode Safari Web Extension host app)
//   2. Apple Local Bridge HTTP server (Swift helper using Apple Translation + NLLanguageRecognizer)
//   3. Browser Built-in Translator API (Chrome on-device model via offscreen document)
import './src/config.js';

const { config } = globalThis.LLT;
const api = config.api;

const NATIVE_HOST_ID = 'com.local.live-translate.bridge';
let cachedBridgeHealth = { ok: false, checkedAt: 0, info: null };
let creatingOffscreen = null;

function isSafariExtension() {
  if (api && api.runtime && typeof api.runtime.getURL === 'function') {
    try {
      if (api.runtime.getURL('').startsWith('safari-web-extension://')) return true;
    } catch {
      // ignore
    }
  }
  return typeof browser !== 'undefined' && typeof chrome === 'undefined';
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 1800) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function checkAppleBridge(bridgeUrl, force = false) {
  const now = Date.now();
  const ttl = cachedBridgeHealth.ok ? 10000 : 30000;
  if (!force && now - cachedBridgeHealth.checkedAt < ttl) {
    return cachedBridgeHealth;
  }
  try {
    const res = await fetchWithTimeout(`${bridgeUrl}/health`, {}, 250);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const info = await res.json();
    cachedBridgeHealth = { ok: Boolean(info && info.ok), checkedAt: now, info };
  } catch {
    cachedBridgeHealth = { ok: false, checkedAt: now, info: null };
  }
  return cachedBridgeHealth;
}

async function translateViaNativeMessaging(payload) {
  if (!api || !api.runtime || !api.runtime.sendNativeMessage) {
    throw new Error('Native messaging unavailable');
  }
  return await new Promise((resolve, reject) => {
    try {
      const res = api.runtime.sendNativeMessage(NATIVE_HOST_ID, payload, (reply) => {
        const err = api.runtime.lastError;
        if (err) reject(new Error(err.message));
        else resolve(reply);
      });
      if (res && typeof res.then === 'function') {
        res.then(resolve, reject);
      }
    } catch (err) {
      reject(err);
    }
  });
}

async function translateViaAppleHttp(bridgeUrl, payload) {
  const res = await fetchWithTimeout(
    `${bridgeUrl}/translate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    4000
  );
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(body || `Bridge HTTP ${res.status}`);
  }
  return await res.json();
}

async function ensureOffscreenDocument() {
  if (!api || !api.offscreen) return false;
  try {
    const existing = await api.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT'],
    });
    if (existing && existing.length > 0) return true;
  } catch {
    // Older browsers without getContexts fall through to createDocument.
  }

  if (creatingOffscreen) {
    await creatingOffscreen;
    return true;
  }

  creatingOffscreen = api.offscreen
    .createDocument({
      url: 'offscreen.html',
      reasons: ['WORKERS'],
      justification: 'Host on-device browser Translator API for live subtitle translation.',
    })
    .catch((err) => {
      if (!String(err).includes('Only a single offscreen')) throw err;
    })
    .finally(() => {
      creatingOffscreen = null;
    });

  await creatingOffscreen;
  return true;
}

async function sendToOffscreen(message) {
  const ready = await ensureOffscreenDocument();
  if (!ready) {
    return { ok: false, error: 'Offscreen API unavailable in this browser' };
  }
  let lastResult = { ok: false, error: 'No offscreen reply' };
  for (let attempt = 0; attempt < 3; attempt += 1) {
    lastResult = await new Promise((resolve) => {
      try {
        const res = api.runtime.sendMessage({ ...message, __target: 'offscreen' }, (reply) => {
          const err = api.runtime.lastError;
          if (err) resolve({ ok: false, error: err.message });
          else resolve(reply || { ok: false, error: 'No offscreen reply' });
        });
        if (res && typeof res.then === 'function') {
          res.then(resolve, (err) => resolve({ ok: false, error: String(err) }));
        }
      } catch (err) {
        resolve({ ok: false, error: String(err) });
      }
    });

    if (lastResult.ok) return lastResult;
    const msg = String(lastResult.error || '');
    const transient =
      msg.includes('Receiving end does not exist') ||
      msg.includes('Could not establish connection') ||
      msg.includes('No offscreen reply');
    if (!transient) break;
    await new Promise((r) => setTimeout(r, 80 * (attempt + 1)));
  }
  return lastResult;
}

async function handleTranslate(msg) {
  const settings = await config.loadSettings();
  const payload = {
    text: config.normalizeText(msg.text),
    source: msg.source || 'en',
    target: msg.target || settings.targetLanguage || 'ko',
    verifiedEnglish: Boolean(msg.verifiedEnglish),
  };
  if (!payload.text) return { ok: false, error: 'Empty text' };

  const pref = settings.enginePreference || 'auto';

  // 1. Apple Native Messaging (Safari Web Extension host app)
  if ((pref === 'auto' || pref === 'apple-bridge') && isSafariExtension()) {
    try {
      const reply = await translateViaNativeMessaging({ type: 'translate', ...payload });
      if (reply && reply.ok && reply.translatedText) {
        return { ok: true, translatedText: reply.translatedText, engine: 'apple-native' };
      }
      if (reply && reply.error) {
        return { ok: false, error: reply.error, engine: 'apple-native' };
      }
      if (reply && reply.skipped) {
        return { ok: false, error: 'Skipped non-English text', engine: 'apple-native' };
      }
    } catch (err) {
      return { ok: false, error: `Safari native bridge error: ${err.message}`, engine: 'apple-native' };
    }
  }

  // 2. Apple Local HTTP Bridge (Swift helper on 127.0.0.1:48231)
  if (pref === 'auto' || pref === 'apple-bridge') {
    const health = await checkAppleBridge(settings.bridgeUrl);
    if (health.ok) {
      try {
        const reply = await translateViaAppleHttp(settings.bridgeUrl, payload);
        if (reply && reply.translatedText) {
          return {
            ok: true,
            translatedText: reply.translatedText,
            engine: reply.engine || 'apple-translation',
          };
        }
        if (reply && reply.skipped) {
          return { ok: false, error: 'Skipped non-English text', engine: 'apple-translation' };
        }
      } catch (err) {
        cachedBridgeHealth.ok = false;
        if (pref === 'apple-bridge') {
          return { ok: false, error: `Apple Bridge error: ${err.message}`, engine: 'apple-bridge' };
        }
      }
    } else if (pref === 'apple-bridge') {
      return {
        ok: false,
        error: 'Apple Local Bridge not running (127.0.0.1:48231)',
        engine: 'apple-bridge',
      };
    }
  }

  // 3. Browser Built-in Translator API (Chrome/Edge on-device)
  if (pref === 'auto' || pref === 'browser-builtin') {
    const browserTarget = config.normalizeTargetForBrowser(payload.target);
    const reply = await sendToOffscreen({
      type: 'OFFSCREEN_TRANSLATE',
      text: payload.text,
      source: payload.source,
      target: browserTarget,
    });
    if (reply && reply.ok && reply.translatedText) {
      return { ok: true, translatedText: reply.translatedText, engine: 'browser-builtin' };
    }
    return {
      ok: false,
      error: (reply && reply.error) || 'No local translation engine available',
      engine: 'browser-builtin',
    };
  }

  return { ok: false, error: 'No local translation engine configured', engine: 'none' };
}

async function handleGetEngineStatus(force = false) {
  const settings = await config.loadSettings();
  const safari = isSafariExtension();
  const targetLang = settings.targetLanguage || 'ko';

  if (safari) {
    let nativeInfo = { ok: false, state: 'unknown', error: null };
    try {
      const reply = await translateViaNativeMessaging({
        type: 'health',
        source: 'en',
        target: targetLang,
      });
      nativeInfo = {
        ok: Boolean(reply && reply.ok),
        state: (reply && reply.state) || (reply && reply.ok ? 'installed' : 'unavailable'),
        error: reply && reply.error ? reply.error : null,
      };
    } catch (err) {
      nativeInfo = { ok: false, state: 'error', error: err.message };
    }
    return {
      ok: true,
      isSafari: true,
      appleBridge: {
        ok: nativeInfo.ok,
        url: 'native-messaging',
        info: nativeInfo,
      },
      browserBuiltin: { available: false, state: 'unsupported' },
      enginePreference: settings.enginePreference,
    };
  }

  const health = await checkAppleBridge(settings.bridgeUrl, force);
  let browserStatus = { available: false, state: 'unavailable' };

  if (api && api.offscreen) {
    const target = config.normalizeTargetForBrowser(targetLang);
    const resp = await sendToOffscreen({
      type: 'OFFSCREEN_CHECK',
      source: 'en',
      target,
    });
    if (resp && resp.ok) {
      browserStatus = { available: true, state: resp.state || 'available' };
    } else {
      browserStatus = { available: false, state: (resp && resp.state) || 'unavailable', error: resp && resp.error };
    }
  }

  return {
    ok: true,
    isSafari: false,
    appleBridge: {
      ok: health.ok,
      url: settings.bridgeUrl,
      info: health.info,
    },
    browserBuiltin: browserStatus,
    enginePreference: settings.enginePreference,
  };
}

if (api && api.runtime && api.runtime.onMessage) {
  api.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || msg.__target === 'offscreen') return false;

    if (msg.type === 'LLT_TRANSLATE') {
      handleTranslate(msg).then(sendResponse);
      return true;
    }

    if (msg.type === 'LLT_GET_ENGINE_STATUS') {
      handleGetEngineStatus(Boolean(msg.force)).then(sendResponse);
      return true;
    }

    if (msg.type === 'LLT_WARMUP_BROWSER') {
      const target = config.normalizeTargetForBrowser(msg.target || 'ko');
      sendToOffscreen({ type: 'OFFSCREEN_WARMUP', source: 'en', target }).then(sendResponse);
      return true;
    }

    return false;
  });
}
