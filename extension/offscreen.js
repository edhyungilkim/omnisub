// Offscreen document hosting Chrome's on-device Translator API on the extension origin.
// Memory-optimized: keeps only the active language-pair Translator instance alive,
// calls .destroy() on language switch, and auto-releases after 5 minutes of idle time.
const translators = new Map();
const pendingCreates = new Map();
const IDLE_TIMEOUT_MS = 5 * 60 * 1000;
let idleTimer = null;

function hasTranslatorApi() {
  return typeof self !== 'undefined' && 'Translator' in self;
}

function destroyInstance(instance) {
  if (instance && typeof instance.destroy === 'function') {
    try { instance.destroy(); } catch { /* ignore */ }
  }
}

function releaseOtherTranslators(keepKey) {
  for (const [k, instance] of translators.entries()) {
    if (k !== keepKey) {
      destroyInstance(instance);
      translators.delete(k);
    }
  }
}

function resetIdleTimer() {
  if (idleTimer) clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    idleTimer = null;
    releaseOtherTranslators(null);
  }, IDLE_TIMEOUT_MS);
}

async function checkAvailability(source, target) {
  if (!hasTranslatorApi()) {
    return { ok: false, state: 'unsupported', error: 'Browser built-in Translator API not supported' };
  }
  try {
    const state = await self.Translator.availability({
      sourceLanguage: source,
      targetLanguage: target,
    });
    return { ok: state !== 'unavailable', state };
  } catch (err) {
    return { ok: false, state: 'unavailable', error: String(err) };
  }
}

async function getTranslator(source, target) {
  const key = `${source}|${target}`;
  resetIdleTimer();
  if (translators.has(key)) return translators.get(key);
  if (pendingCreates.has(key)) return pendingCreates.get(key);

  // Free memory held by any previous language pair before loading a new one.
  releaseOtherTranslators(key);

  const createPromise = (async () => {
    const availability = await checkAvailability(source, target);
    if (!availability.ok) {
      throw new Error(availability.error || `Translator ${availability.state}`);
    }
    const instance = await self.Translator.create({
      sourceLanguage: source,
      targetLanguage: target,
      monitor(m) {
        m.addEventListener('downloadprogress', (e) => {
          const pct = e.total ? Math.floor((e.loaded / e.total) * 100) : Math.floor((e.loaded || 0) * 100);
          chrome.runtime.sendMessage({
            type: 'LLT_DOWNLOAD_PROGRESS',
            source,
            target,
            percent: pct,
          }).catch(() => {});
        });
      },
    });
    translators.set(key, instance);
    resetIdleTimer();
    return instance;
  })().finally(() => {
    pendingCreates.delete(key);
  });

  pendingCreates.set(key, createPromise);
  return createPromise;
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || msg.__target !== 'offscreen') return false;

  if (msg.type === 'OFFSCREEN_CHECK') {
    checkAvailability(msg.source || 'en', msg.target || 'ko').then(sendResponse);
    return true;
  }

  if (msg.type === 'OFFSCREEN_WARMUP') {
    getTranslator(msg.source || 'en', msg.target || 'ko')
      .then(() => sendResponse({ ok: true, state: 'available' }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (msg.type === 'OFFSCREEN_RELEASE') {
    if (idleTimer) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
    releaseOtherTranslators(null);
    sendResponse({ ok: true });
    return false;
  }

  if (msg.type === 'OFFSCREEN_TRANSLATE') {
    (async () => {
      try {
        const key = `${msg.source || 'en'}|${msg.target || 'ko'}`;
        if (!translators.has(key)) {
          const avail = await checkAvailability(msg.source || 'en', msg.target || 'ko');
          if (avail.state === 'downloadable' || avail.state === 'after-download') {
            sendResponse({
              ok: false,
              state: 'downloadable',
              error: 'Click "Download Pack" in the OmniSub popup once to install the on-device pack.',
            });
            return;
          }
          if (avail.state === 'unavailable' || avail.state === 'no') {
            sendResponse({
              ok: false,
              state: 'unavailable',
              error: avail.error || 'Browser built-in translator unavailable for this language pair.',
            });
            return;
          }
        }
        const translator = await getTranslator(msg.source || 'en', msg.target || 'ko');
        const translatedText = await translator.translate(msg.text);
        resetIdleTimer();
        sendResponse({ ok: true, translatedText });
      } catch (err) {
        sendResponse({ ok: false, error: err.message });
      }
    })();
    return true;
  }

  return false;
});
