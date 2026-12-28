// Offscreen document hosting Chrome's on-device Translator API on the extension origin
// so downloaded language packs are cached once across YouTube, Netflix, Prime, and all sites.
const translators = new Map();
const pendingCreates = new Map();

function hasTranslatorApi() {
  return typeof self !== 'undefined' && 'Translator' in self;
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
  if (translators.has(key)) return translators.get(key);
  if (pendingCreates.has(key)) return pendingCreates.get(key);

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

  if (msg.type === 'OFFSCREEN_TRANSLATE') {
    (async () => {
      try {
        const avail = await checkAvailability(msg.source || 'en', msg.target || 'ko');
        if ((avail.state === 'downloadable' || avail.state === 'after-download') && !translators.has(`${msg.source || 'en'}|${msg.target || 'ko'}`)) {
          sendResponse({
            ok: false,
            state: 'downloadable',
            error: 'Click "Warm Up / Download Pack" in popup once to install on-device pack.',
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
        const translator = await getTranslator(msg.source || 'en', msg.target || 'ko');
        const translatedText = await translator.translate(msg.text);
        sendResponse({ ok: true, translatedText });
      } catch (err) {
        sendResponse({ ok: false, error: err.message });
      }
    })();
    return true;
  }

  return false;
});
