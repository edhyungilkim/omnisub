// Content script coordinator: selects the best caption adapter, stabilizes rapid updates,
// detects English cues, deduplicates/caches translations, and drives the overlay.
(function () {
  if (window.__LLT_CONTENT_BOOTED__) return;
  window.__LLT_CONTENT_BOOTED__ = true;

  const { config, detect, subtitle, cache: cacheMod, overlay: overlayMod, adapters } = globalThis.LLT;
  const api = config.api;
  const hostname = window.location.hostname;

  const cueCache = cacheMod.createCache(300);
  let settings = { ...config.DEFAULT_SETTINGS };
  let activeAdapter = null;
  let overlay = null;
  let debounceTimer = null;
  let lastRawText = '';
  let lastRenderedSource = '';
  let lastHref = window.location.href;
  let navWatchTimer = null;
  let lastLatencyMs = null;
  let lastEngine = 'none';
  let lastError = null;
  let lastToastedError = null;
  let retryAfterMs = 0;
  let seq = 0;
  const pageTranslators = new Map();

  function releasePageTranslators() {
    for (const instance of pageTranslators.values()) {
      if (instance && typeof instance.destroy === 'function') {
        try { instance.destroy(); } catch { /* ignore */ }
      }
    }
    pageTranslators.clear();
  }

  async function translateDirectlyInPage(text, targetLanguage) {
    if (typeof globalThis === 'undefined' || !('Translator' in globalThis)) {
      return null;
    }
    const target = config.normalizeTargetForBrowser(targetLanguage);
    const key = `en|${target}`;
    try {
      let instance = pageTranslators.get(key);
      if (!instance) {
        releasePageTranslators();
        const state = await globalThis.Translator.availability({
          sourceLanguage: 'en',
          targetLanguage: target,
        });
        if (state !== 'available' && state !== 'readily') {
          return null;
        }
        instance = await globalThis.Translator.create({
          sourceLanguage: 'en',
          targetLanguage: target,
        });
        pageTranslators.set(key, instance);
      }
      return await instance.translate(text);
    } catch {
      pageTranslators.delete(key);
      return null;
    }
  }

  function getBuiltinAdapter() {
    if (adapters.youtube && adapters.youtube.matches(hostname)) {
      return adapters.youtube.createAdapter();
    }
    if (adapters.netflix && adapters.netflix.matches(hostname)) {
      return adapters.netflix.createAdapter();
    }
    if (adapters.prime && adapters.prime.matches(hostname)) {
      return adapters.prime.createAdapter();
    }
    if (adapters.html5) {
      return adapters.html5.createAdapter();
    }
    return null;
  }

  function selectAdapter() {
    const builtin = getBuiltinAdapter();
    const customSelector = settings.customSelectors && settings.customSelectors[hostname];
    if (customSelector && adapters.picker) {
      // Pass built-in adapter as fallback so a brittle/stale custom selector never breaks built-in sites.
      return adapters.picker.createCustomAdapter(customSelector, builtin);
    }
    return builtin;
  }

  function sendMessage(message) {
    return new Promise((resolve) => {
      if (!api || !api.runtime || !api.runtime.sendMessage) {
        resolve({ ok: false, error: 'Runtime messaging unavailable' });
        return;
      }
      try {
        const res = api.runtime.sendMessage(message, (response) => {
          const err = api.runtime.lastError;
          if (err) {
            resolve({ ok: false, error: err.message });
          } else {
            resolve(response || { ok: false, error: 'No response' });
          }
        });
        if (res && typeof res.then === 'function') {
          res.then(resolve, (err) => resolve({ ok: false, error: String(err) }));
        }
      } catch (err) {
        resolve({ ok: false, error: String(err) });
      }
    });
  }

  async function translateText(text, targetLanguage) {
    const t0 = performance.now();
    const result = await cueCache.getOrCompute('en', targetLanguage, text, async () => {
      const resp = await sendMessage({
        type: 'LLT_TRANSLATE',
        text,
        source: 'en',
        target: targetLanguage,
        verifiedEnglish: true,
      });
      if (!resp || !resp.ok) {
        // Fallback: if background/offscreen hit a transient hiccup but browser model is already installed,
        // translate directly with globalThis.Translator in-page.
        const direct =
          settings.enginePreference !== 'apple-bridge'
            ? await translateDirectlyInPage(text, targetLanguage)
            : null;
        if (direct) {
          lastError = null;
          lastToastedError = null;
          lastEngine = 'browser-builtin-direct';
          return direct;
        }

        lastError = (resp && resp.error) || 'No local translation engine ready';
        lastEngine = (resp && resp.engine) || 'none';
        if (overlay && lastError !== lastToastedError) {
          lastToastedError = lastError;
          overlay.showToast(`OmniSub: ${lastError}`, 3800);
        }
        return null;
      }
      lastError = null;
      lastToastedError = null;
      lastEngine = resp.engine || 'local';
      return resp.translatedText;
    });

    lastLatencyMs = result.cached ? 0 : Math.round(performance.now() - t0);
    return result;
  }

  async function handleCaptionText(rawText) {
    const normalized = subtitle
      ? subtitle.normalizeMultiline(rawText)
      : config.normalizeText(rawText);
    if (normalized === lastRawText) return;
    lastRawText = normalized;

    if (!settings.enabled || !normalized) {
      if (debounceTimer) clearTimeout(debounceTimer);
      seq += 1;
      lastRenderedSource = '';
      overlay.hide();
      return;
    }

    // Minimal debounce (15ms ≈ 1 frame) coalesces multi-node DOM mutations without adding noticeable delay.
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(async () => {
      const mySeq = ++seq;
      const parsed = subtitle
        ? subtitle.parseCue(normalized)
        : {
            segments: [{ prefix: '', text: detect.prepareForTranslation(normalized), translate: true }],
            sourceDisplay: detect.prepareForTranslation(normalized),
          };

      if (!parsed.segments.length) {
        overlay.hide();
        return;
      }

      const dialogueSample = parsed.segments.map((s) => s.text).join(' ');
      if (!detect.isLikelyEnglish(dialogueSample)) {
        // Non-English or pure music marker: hide translated line rather than mangling it.
        overlay.hide();
        return;
      }

      const prepared = parsed.sourceDisplay;
      if (!prepared) {
        overlay.hide();
        return;
      }

      // Immediately show source cue in dual mode while waiting for local translation if changed.
      if (settings.displayMode === 'dual' && lastRenderedSource !== prepared) {
        overlay.render({
          sourceText: prepared,
          translatedText: '',
          displayMode: 'dual',
          settings,
        });
      }

      const { translatedText: translated, anyFailed } = subtitle
        ? await subtitle.translateParsedCue(parsed, async (segText) => {
            if (!detect.isLikelyEnglish(segText)) return segText;
            const res = await translateText(segText, settings.targetLanguage);
            return res.value || null;
          })
        : await (async () => {
            const res = await translateText(prepared, settings.targetLanguage);
            return { translatedText: res.value || '', anyFailed: !res.value };
          })();

      if (mySeq !== seq) return; // Stale cue arrived after a newer subtitle.

      if (translated) {
        lastRenderedSource = prepared;
        overlay.render({
          sourceText: prepared,
          translatedText: translated,
          displayMode: settings.displayMode,
          settings,
        });
      } else if (anyFailed) {
        // Retry transiently failed cues after a short cooldown without spamming the engine.
        if (lastRawText === normalized && Date.now() >= retryAfterMs) {
          retryAfterMs = Date.now() + 2000;
          lastRawText = '';
        }
        if (settings.displayMode === 'dual') {
          overlay.render({
            sourceText: prepared,
            translatedText: '',
            displayMode: 'dual',
            settings,
          });
        } else {
          overlay.hide();
        }
      }
    }, 15);
  }

  function applySettingsToRuntime() {
    if (!overlay || !activeAdapter) return;
    overlay.applyStyle(settings);
    activeAdapter.setNativeHidden(settings.enabled && settings.hideNativeCaptions);
    if (!settings.enabled) {
      releasePageTranslators();
      overlay.hide();
    } else if (lastRawText) {
      // Re-translate / re-render current caption immediately on toggle or language switch.
      const prev = lastRawText;
      lastRawText = '';
      handleCaptionText(prev);
    }
  }

  function mountAdapter() {
    if (activeAdapter) {
      activeAdapter.detach();
      activeAdapter = null;
    }
    if (overlay) {
      overlay.destroy();
      overlay = null;
    }

    activeAdapter = selectAdapter();
    if (!activeAdapter) return;

    overlay = overlayMod.createOverlay(
      () => activeAdapter.findPlayerContainer(),
      (posPatch) => {
        settings = { ...settings, ...posPatch };
        config.saveSettings(posPatch);
      }
    );
    overlay.applyStyle(settings);
    activeAdapter.setNativeHidden(settings.enabled && settings.hideNativeCaptions);
    activeAdapter.attach(handleCaptionText);
  }

  function handleNavigationChange() {
    if (window.location.href === lastHref) return;
    lastHref = window.location.href;
    if (debounceTimer) clearTimeout(debounceTimer);
    seq += 1;
    lastRawText = '';
    lastRenderedSource = '';
    lastError = null;
    lastToastedError = null;
    retryAfterMs = 0;
    if (overlay) {
      overlay.hide();
      overlay.applyStyle(settings);
    }
    if (activeAdapter) {
      activeAdapter.setNativeHidden(settings.enabled && settings.hideNativeCaptions);
      const current = activeAdapter.readCaption ? activeAdapter.readCaption() : '';
      if (current) handleCaptionText(current);
    }
  }

  async function init() {
    settings = await config.loadSettings();
    mountAdapter();

    if (navWatchTimer) clearInterval(navWatchTimer);
    navWatchTimer = setInterval(handleNavigationChange, 1000);
    window.addEventListener('popstate', handleNavigationChange);
    window.addEventListener('hashchange', handleNavigationChange);
    window.addEventListener('pagehide', () => {
      if (debounceTimer) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }
      releasePageTranslators();
      cueCache.clear();
    });

    if (api && api.storage && api.storage.onChanged) {
      api.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local') return;
        let needsRemount = false;
        let needsRetranslate = false;
        const next = { ...settings };
        for (const [key, change] of Object.entries(changes)) {
          if (key === 'customSelectors') {
            if (JSON.stringify(next.customSelectors || {}) === JSON.stringify(change.newValue || {})) {
              continue;
            }
            next.customSelectors = change.newValue || {};
            needsRemount = true;
            continue;
          }
          if (next[key] === change.newValue) continue;
          next[key] = change.newValue;
          if (key === 'targetLanguage') {
            lastRenderedSource = '';
            releasePageTranslators();
            cueCache.clear();
            needsRetranslate = true;
          }
          if (key === 'enabled' || key === 'displayMode') {
            needsRetranslate = true;
          }
        }
        settings = next;
        if (needsRemount) {
          mountAdapter();
        } else if (needsRetranslate) {
          applySettingsToRuntime();
        } else {
          if (overlay) overlay.applyStyle(settings);
          if (activeAdapter) {
            activeAdapter.setNativeHidden(settings.enabled && settings.hideNativeCaptions);
          }
        }
      });
    }

    if (api && api.runtime && api.runtime.onMessage) {
      api.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
        if (!msg || !msg.type) return false;

        if (msg.type === 'LLT_GET_PAGE_STATUS') {
          const videos = document.querySelectorAll('video');
          const overlayEl = document.querySelector('.llt-overlay');
          sendResponse({
            ok: true,
            hostname,
            url: window.location.href,
            adapterId: activeAdapter ? activeAdapter.id : 'none',
            adapterLabel: activeAdapter ? activeAdapter.label : 'None',
            customSelector:
              (settings.customSelectors && settings.customSelectors[hostname]) || null,
            repositionMode: overlay ? overlay.isRepositionMode() : false,
            videoCount: videos.length,
            overlayMounted: Boolean(overlayEl && overlayEl.isConnected),
            overlayParent: overlayEl && overlayEl.parentElement ? overlayEl.parentElement.className || overlayEl.parentElement.id || overlayEl.parentElement.tagName : 'none',
            lastLatencyMs,
            lastEngine,
            lastError,
            cache: cueCache.stats(),
            hasCaptionNow: Boolean(lastRawText),
            captionPreview: lastRawText ? lastRawText.slice(0, 60) : '',
          });
          return false;
        }

        if (msg.type === 'LLT_APPLY_SETTINGS' && msg.settings) {
          const prev = settings;
          settings = { ...settings, ...msg.settings };
          if (overlay) {
            overlay.applyStyle(settings);
            // If adjusting appearance while no caption is on screen, briefly show a preview.
            const styleChanged =
              prev.fontSize !== settings.fontSize ||
              prev.bgOpacity !== settings.bgOpacity ||
              prev.bgColor !== settings.bgColor ||
              prev.textColor !== settings.textColor ||
              prev.sourceTextColor !== settings.sourceTextColor ||
              prev.bottomOffsetPct !== settings.bottomOffsetPct ||
              prev.horizontalOffsetPct !== settings.horizontalOffsetPct;
            if (styleChanged && (!lastRawText || !overlay.isVisible()) && !overlay.isRepositionMode()) {
              overlay.flashPreview(settings, 1600);
            }
          }
          if (activeAdapter) {
            activeAdapter.setNativeHidden(settings.enabled && settings.hideNativeCaptions);
          }
          if (
            prev.enabled !== settings.enabled ||
            prev.displayMode !== settings.displayMode ||
            prev.targetLanguage !== settings.targetLanguage
          ) {
            if (prev.targetLanguage !== settings.targetLanguage) {
              lastRenderedSource = '';
            }
            applySettingsToRuntime();
          }
          sendResponse({ ok: true });
          return false;
        }

        if (msg.type === 'LLT_SET_REPOSITION_MODE') {
          if (!overlay) {
            sendResponse({ ok: false, error: 'Overlay not ready' });
            return false;
          }
          const next = typeof msg.active === 'boolean' ? msg.active : !overlay.isRepositionMode();
          overlay.setRepositionMode(next, settings);
          sendResponse({ ok: true, repositionMode: next });
          return false;
        }

        if (msg.type === 'LLT_START_PICKER') {
          if (!adapters.picker) {
            sendResponse({ ok: false, error: 'Picker unavailable' });
            return false;
          }
          adapters.picker.startPicker().then(async (selector) => {
            if (selector) {
              await config.saveSettings({
                customSelectors: { [hostname]: selector },
              });
              if (overlay) overlay.showToast(`Saved subtitle box for ${hostname}`);
            }
            sendResponse({ ok: Boolean(selector), selector });
          });
          return true;
        }

        if (msg.type === 'LLT_CLEAR_CUSTOM_SELECTOR') {
          const updated = { ...(settings.customSelectors || {}) };
          delete updated[hostname];
          if (api.storage && api.storage.local) {
            api.storage.local.set({ customSelectors: updated }, () => {
              sendResponse({ ok: true });
            });
          } else {
            settings = { ...settings, customSelectors: updated };
            sendResponse({ ok: true });
          }
          return true;
        }

        return false;
      });
    }
  }

  init();
})();
