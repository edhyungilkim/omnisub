(async function () {
  const { config, updater } = globalThis.LLT;
  const api = config.api;
  const isSafariExt = Boolean(
    api && api.runtime && typeof api.runtime.getURL === 'function' &&
      api.runtime.getURL('').startsWith('safari-web-extension://')
  );
  const currentVersion =
    api && api.runtime && typeof api.runtime.getManifest === 'function'
      ? api.runtime.getManifest().version || '1.0.0'
      : '1.0.0';

  const els = {
    enabledToggle: document.getElementById('enabledToggle'),
    targetLanguage: document.getElementById('targetLanguage'),
    headerTarget: document.getElementById('headerTarget'),
    displayMode: document.getElementById('displayMode'),
    hideNative: document.getElementById('hideNative'),
    fontSizeVal: document.getElementById('fontSizeVal'),
    bottomOffsetVal: document.getElementById('bottomOffsetVal'),
    horizontalOffsetVal: document.getElementById('horizontalOffsetVal'),
    dragModeBtn: document.getElementById('dragModeBtn'),
    resetPosBtn: document.getElementById('resetPosBtn'),
    engineRow: document.getElementById('engineRow'),
    enginePreference: document.getElementById('enginePreference'),
    siteStatus: document.getElementById('siteStatus'),
    engineStatusLabel: document.getElementById('engineStatusLabel'),
    engineStatusBadge: document.getElementById('engineStatusBadge'),
    captionStatus: document.getElementById('captionStatus'),
    latencyStatus: document.getElementById('latencyStatus'),
    errorHint: document.getElementById('errorHint'),
    warmupBtn: document.getElementById('warmupBtn'),
    pickBtn: document.getElementById('pickBtn'),
    clearPickerBtn: document.getElementById('clearPickerBtn'),
    copyDebugBtn: document.getElementById('copyDebugBtn'),
    appVersionText: document.getElementById('appVersionText'),
    checkUpdateBtn: document.getElementById('checkUpdateBtn'),
    updateBanner: document.getElementById('updateBanner'),
    updateBannerTitle: document.getElementById('updateBannerTitle'),
    updateBannerSub: document.getElementById('updateBannerSub'),
    updateViewBtn: document.getElementById('updateViewBtn'),
    updateModal: document.getElementById('updateModal'),
    updateModalTitle: document.getElementById('updateModalTitle'),
    updateModalSub: document.getElementById('updateModalSub'),
    updateNotes: document.getElementById('updateNotes'),
    updateDownloadBtn: document.getElementById('updateDownloadBtn'),
    updateLaterBtn: document.getElementById('updateLaterBtn'),
    updateSkipBtn: document.getElementById('updateSkipBtn'),
    updateCloseBtn: document.getElementById('updateCloseBtn'),
  };

  if (els.appVersionText) {
    els.appVersionText.textContent = `v${currentVersion}`;
  }
  let latestUpdate = null;

  function renderUpdateNotes(container, markdown) {
    container.textContent = '';
    const parsed = updater ? updater.parseNotesLines(markdown) : [];
    if (!parsed.length) {
      const p = document.createElement('div');
      p.textContent = 'Bug fixes and performance improvements.';
      container.appendChild(p);
      return;
    }
    for (const item of parsed) {
      const div = document.createElement('div');
      if (item.kind === 'heading') div.className = 'update-note-heading';
      else if (item.kind === 'bullet') div.className = 'update-note-bullet';
      div.textContent = item.text;
      container.appendChild(div);
    }
  }

  function openUpdateModal(info) {
    if (!info || !els.updateModal) return;
    latestUpdate = info;
    els.updateModalTitle.textContent = `OmniSub v${info.latestVersion}`;
    els.updateModalSub.textContent = `v${info.currentVersion} → v${info.latestVersion}`;
    renderUpdateNotes(els.updateNotes, info.notes);
    els.updateModal.hidden = false;
  }

  function closeUpdateModal() {
    if (els.updateModal) els.updateModal.hidden = true;
  }

  function openExternalUrl(url) {
    if (!url || (updater && !updater.isSafeGithubUrl(url))) return;
    if (api && api.tabs && typeof api.tabs.create === 'function') {
      try {
        api.tabs.create({ url });
        return;
      } catch {
        // fallback below
      }
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  async function runUpdateCheck({ force = false } = {}) {
    if (!updater) return;
    if (force && els.checkUpdateBtn) {
      els.checkUpdateBtn.disabled = true;
      els.checkUpdateBtn.textContent = 'Checking…';
    }
    const info = await updater.checkForUpdates({
      currentVersion,
      force,
      isSafari: isSafariExt,
    });
    if (force && els.checkUpdateBtn) {
      els.checkUpdateBtn.disabled = false;
      els.checkUpdateBtn.textContent = info.hasUpdate
        ? `v${info.latestVersion} available`
        : (info.ok ? 'Up to date' : 'Retry');
      if (!info.hasUpdate && info.ok) {
        setTimeout(() => {
          if (els.checkUpdateBtn) els.checkUpdateBtn.textContent = 'Check';
        }, 2200);
      }
    }
    if (info && info.hasUpdate) {
      latestUpdate = info;
      if (els.updateBanner) {
        els.updateBannerTitle.textContent = `Update v${info.latestVersion} available`;
        els.updateBannerSub.textContent = `You have v${info.currentVersion}`;
        els.updateBanner.hidden = info.skipped && !force;
      }
      if (force) {
        openUpdateModal(info);
      }
    } else if (els.updateBanner) {
      els.updateBanner.hidden = true;
    }
  }

  function sendRuntimeMessage(message) {
    return new Promise((resolve) => {
      try {
        const res = api.runtime.sendMessage(message, (reply) => {
          if (api.runtime.lastError) resolve({ ok: false, error: api.runtime.lastError.message });
          else resolve(reply || { ok: false });
        });
        if (res && typeof res.then === 'function') res.then(resolve, () => resolve({ ok: false }));
      } catch (err) {
        resolve({ ok: false, error: String(err) });
      }
    });
  }

  async function getActiveTab() {
    const tabs = await new Promise((resolve) => {
      try {
        const res = api.tabs.query({ active: true, currentWindow: true }, resolve);
        if (res && typeof res.then === 'function') res.then(resolve, () => resolve([]));
      } catch {
        resolve([]);
      }
    });
    return tabs && tabs[0] ? tabs[0] : null;
  }

  function sendTabMessage(tabId, message) {
    return new Promise((resolve) => {
      try {
        const res = api.tabs.sendMessage(tabId, message, (reply) => {
          if (api.runtime.lastError) resolve({ ok: false, error: api.runtime.lastError.message });
          else resolve(reply || { ok: false });
        });
        if (res && typeof res.then === 'function') res.then(resolve, () => resolve({ ok: false }));
      } catch (err) {
        resolve({ ok: false, error: String(err) });
      }
    });
  }

  function setBadge(el, text, cls) {
    el.textContent = text;
    el.className = `badge ${cls || ''}`.trim();
  }

  function populateLanguages(selected) {
    els.targetLanguage.innerHTML = '';
    for (const lang of config.LANGUAGES) {
      const opt = document.createElement('option');
      opt.value = lang.code;
      opt.textContent = `${lang.name} (${lang.nativeName})`;
      if (lang.code === selected) opt.selected = true;
      els.targetLanguage.appendChild(opt);
    }
    const meta = config.getLanguageMeta(selected);
    els.headerTarget.textContent = meta.name;
  }

  const LIMITS = {
    fontSize: { min: 14, max: 44, unit: 'px', el: els.fontSizeVal },
    bottomOffsetPct: { min: 2, max: 85, unit: '%', el: els.bottomOffsetVal },
    horizontalOffsetPct: { min: 10, max: 90, unit: '%', el: els.horizontalOffsetVal },
  };

  function syncOpacityButtons(val) {
    const num = Number(val ?? 78);
    let closestBtn = null;
    let bestDiff = Infinity;
    document.querySelectorAll('.seg-btn[data-opacity]').forEach((btn) => {
      const diff = Math.abs(Number(btn.dataset.opacity) - num);
      if (diff < bestDiff) {
        bestDiff = diff;
        closestBtn = btn;
      }
      btn.classList.remove('active');
    });
    if (closestBtn) closestBtn.classList.add('active');
  }

  function renderStepperValues() {
    els.fontSizeVal.textContent = `${settings.fontSize}px`;
    els.bottomOffsetVal.textContent = `${settings.bottomOffsetPct ?? 10}%`;
    els.horizontalOffsetVal.textContent = `${settings.horizontalOffsetPct ?? 50}%`;
    syncOpacityButtons(settings.bgOpacity ?? 78);
  }

  let settings = await config.loadSettings();
  populateLanguages(settings.targetLanguage);
  els.enabledToggle.checked = Boolean(settings.enabled);
  els.displayMode.value = settings.displayMode;
  els.hideNative.checked = Boolean(settings.hideNativeCaptions);
  renderStepperValues();
  els.enginePreference.value = settings.enginePreference;

  async function refreshStatus() {
    let engineHint = '';
    const engineResp = await sendRuntimeMessage({ type: 'LLT_GET_ENGINE_STATUS', force: true });
    if (engineResp && engineResp.ok) {
      const b = engineResp.browserBuiltin || {};
      const appleOk = Boolean(engineResp.appleBridge && engineResp.appleBridge.ok);
      const langName = config.getLanguageMeta(settings.targetLanguage || 'ko').name;

      if (engineResp.isSafari) {
        // Safari always uses Apple's native on-device Translation framework; hide Chrome-only controls.
        els.engineRow.hidden = true;
        els.warmupBtn.hidden = true;
        els.engineStatusLabel.textContent = 'Apple On-Device';
        if (appleOk) {
          setBadge(els.engineStatusBadge, 'Ready ✓', 'ok');
        } else {
          const st = engineResp.appleBridge && engineResp.appleBridge.info ? engineResp.appleBridge.info.state : '';
          if (st === 'downloadable') {
            setBadge(els.engineStatusBadge, 'Pack needed', 'warn');
            engineHint = `Download ${langName} in System Settings → General → Language & Region → Translation Languages.`;
          } else {
            setBadge(els.engineStatusBadge, 'Check Settings', 'bad');
            engineHint =
              (engineResp.appleBridge && engineResp.appleBridge.info && engineResp.appleBridge.info.error) ||
              'Native Apple Translation unavailable.';
          }
        }
      } else {
        // Chrome / Chromium: show a single clean status and only show Download button when needed.
        els.engineRow.hidden = false;
        if (appleOk && settings.enginePreference !== 'browser-builtin') {
          els.engineStatusLabel.textContent = 'Apple On-Device';
          setBadge(els.engineStatusBadge, 'Ready ✓', 'ok');
          els.warmupBtn.hidden = true;
        } else if (settings.enginePreference === 'apple-bridge') {
          els.engineStatusLabel.textContent = 'Apple Bridge';
          setBadge(els.engineStatusBadge, 'Not running', 'bad');
          els.warmupBtn.hidden = true;
          engineHint = 'Switch Engine to Auto (Recommended) to use Browser On-Device.';
        } else {
          els.engineStatusLabel.textContent = 'On-Device Pack';
          if (b.state === 'available') {
            setBadge(els.engineStatusBadge, 'Ready ✓', 'ok');
            els.warmupBtn.hidden = true;
          } else if (b.state === 'downloadable') {
            setBadge(els.engineStatusBadge, 'Download needed', 'warn');
            els.warmupBtn.hidden = false;
            els.warmupBtn.textContent = `Download ${langName} Pack`;
          } else if (b.state === 'downloading') {
            setBadge(els.engineStatusBadge, 'Downloading…', 'warn');
            els.warmupBtn.hidden = false;
          } else {
            setBadge(els.engineStatusBadge, 'Unavailable', 'bad');
            els.warmupBtn.hidden = true;
            engineHint = b.error || 'Built-in Translator API unavailable in this browser.';
          }
        }
      }
    }

    const tab = await getActiveTab();
    if (!tab || !tab.id) {
      activeTabId = null;
      els.siteStatus.textContent = 'No active tab';
      return;
    }
    activeTabId = tab.id;
    let tabHostname = '';
    try {
      tabHostname = tab.url ? new URL(tab.url).hostname : '';
    } catch {
      tabHostname = '';
    }
    const savedCustomForHost =
      tabHostname && settings.customSelectors ? settings.customSelectors[tabHostname] : null;
    els.clearPickerBtn.hidden = !savedCustomForHost;

    const pageResp = await sendTabMessage(tab.id, { type: 'LLT_GET_PAGE_STATUS' });
    if (pageResp && pageResp.ok) {
      els.siteStatus.textContent = pageResp.adapterLabel || pageResp.hostname;
      if (pageResp.captionPreview) {
        els.captionStatus.textContent = `"${pageResp.captionPreview}"`;
      } else {
        els.captionStatus.textContent = 'None detected';
      }
      if (pageResp.lastLatencyMs !== null && pageResp.lastLatencyMs !== undefined) {
        const hitInfo = pageResp.cache ? ` (${pageResp.cache.hits} hits)` : '';
        els.latencyStatus.textContent = `${pageResp.lastLatencyMs} ms${hitInfo}`;
      } else {
        els.latencyStatus.textContent = pageResp.hasCaptionNow ? 'Waiting…' : 'No caption yet';
      }
      els.clearPickerBtn.hidden = !pageResp.customSelector && !savedCustomForHost;
      const dragging = Boolean(pageResp.repositionMode);
      els.dragModeBtn.classList.toggle('active', dragging);
      els.dragModeBtn.textContent = dragging ? 'Done Moving' : 'Drag on Video';
      if (pageResp.lastError) {
        els.errorHint.textContent = pageResp.lastError;
        els.errorHint.hidden = false;
      } else if (engineHint) {
        els.errorHint.textContent = engineHint;
        els.errorHint.hidden = false;
      } else {
        els.errorHint.hidden = true;
      }
    } else {
      els.siteStatus.textContent = 'Refresh tab';
      els.captionStatus.textContent = 'Not connected';
      els.errorHint.textContent = engineHint || 'Refresh this video tab once after reloading the extension.';
      els.errorHint.hidden = false;
    }
  }

  let activeTabId = null;
  let saveTimer = null;
  let dirtyPatch = {};

  const initialTab = await getActiveTab();
  activeTabId = initialTab && initialTab.id ? initialTab.id : null;

  function flushPendingSave() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    const keys = Object.keys(dirtyPatch);
    if (keys.length) {
      const toSave = dirtyPatch;
      dirtyPatch = {};
      config.saveSettings(toSave);
    }
  }

  window.addEventListener('pagehide', flushPendingSave);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPendingSave();
  });

  function pushLiveSettings(patch) {
    if (!activeTabId) return;
    // Direct message to active tab for instant 60fps updates (no storage lag/race).
    sendTabMessage(activeTabId, { type: 'LLT_APPLY_SETTINGS', settings: patch });
  }

  function update(patch, { instant = false, refresh = false } = {}) {
    settings = { ...settings, ...patch };
    dirtyPatch = { ...dirtyPatch, ...patch };
    if (patch.targetLanguage) {
      els.headerTarget.textContent = config.getLanguageMeta(patch.targetLanguage).name;
    }
    pushLiveSettings(patch);

    if (saveTimer) clearTimeout(saveTimer);
    if (instant) {
      const toSave = dirtyPatch;
      dirtyPatch = {};
      saveTimer = null;
      config.saveSettings(toSave).then(() => {
        if (refresh) refreshStatus();
      });
    } else {
      saveTimer = setTimeout(() => {
        saveTimer = null;
        const toSave = dirtyPatch;
        dirtyPatch = {};
        config.saveSettings(toSave);
      }, 60);
    }
  }

  els.enabledToggle.addEventListener('change', () => update({ enabled: els.enabledToggle.checked }, { instant: true, refresh: true }));
  els.targetLanguage.addEventListener('change', () => update({ targetLanguage: els.targetLanguage.value }, { instant: true, refresh: true }));
  els.displayMode.addEventListener('change', () => update({ displayMode: els.displayMode.value }, { instant: true }));
  els.hideNative.addEventListener('change', () => update({ hideNativeCaptions: els.hideNative.checked }, { instant: true }));
  els.enginePreference.addEventListener('change', () => update({ enginePreference: els.enginePreference.value }, { instant: true, refresh: true }));
  document.querySelectorAll('.step-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.stepTarget;
      const delta = Number(btn.dataset.step);
      const spec = LIMITS[key];
      if (!spec) return;
      const nextVal = Math.max(spec.min, Math.min(spec.max, Number(settings[key] ?? 0) + delta));
      spec.el.textContent = `${nextVal}${spec.unit}`;
      update({ [key]: nextVal }, { instant: true });
    });
  });

  document.querySelectorAll('.seg-btn[data-opacity]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = Number(btn.dataset.opacity);
      syncOpacityButtons(val);
      update({ bgOpacity: val }, { instant: true });
    });
  });

  els.dragModeBtn.addEventListener('click', async () => {
    const tab = await getActiveTab();
    if (!tab || !tab.id) return;
    activeTabId = tab.id;
    const resp = await sendTabMessage(tab.id, { type: 'LLT_SET_REPOSITION_MODE' });
    if (resp && resp.ok && resp.repositionMode) {
      window.close();
    } else {
      refreshStatus();
    }
  });

  els.resetPosBtn.addEventListener('click', () => {
    settings.bottomOffsetPct = 10;
    settings.horizontalOffsetPct = 50;
    renderStepperValues();
    update({ bottomOffsetPct: 10, horizontalOffsetPct: 50 }, { instant: true });
  });

  // Trigger Chrome's built-in on-device Translator model download inside a user gesture.
  els.warmupBtn.addEventListener('click', async () => {
    els.warmupBtn.disabled = true;
    els.warmupBtn.textContent = 'Preparing local model…';
    const target = config.normalizeTargetForBrowser(settings.targetLanguage || 'ko');
    try {
      if ('Translator' in self) {
        const translator = await self.Translator.create({
          sourceLanguage: 'en',
          targetLanguage: target,
          monitor(m) {
            m.addEventListener('downloadprogress', (e) => {
              const pct = e.total ? Math.floor((e.loaded / e.total) * 100) : Math.floor((e.loaded || 0) * 100);
              els.warmupBtn.textContent = `Downloading ${pct}%…`;
            });
          },
        });
        // Warm test translation
        await translator.translate('Hello');
        if (typeof translator.destroy === 'function') translator.destroy();
        // Also warm the offscreen cached instance
        await sendRuntimeMessage({ type: 'LLT_WARMUP_BROWSER', target: settings.targetLanguage });
        els.warmupBtn.textContent = 'Model Ready ✓';
      } else {
        const resp = await sendRuntimeMessage({ type: 'LLT_WARMUP_BROWSER', target: settings.targetLanguage });
        els.warmupBtn.textContent = resp && resp.ok ? 'Model Ready ✓' : 'Download unavailable';
      }
    } catch (err) {
      els.errorHint.textContent = String(err.message || err);
      els.errorHint.hidden = false;
      els.warmupBtn.textContent = 'Download Language Pack';
    } finally {
      els.warmupBtn.disabled = false;
      refreshStatus();
    }
  });

  els.pickBtn.addEventListener('click', async () => {
    const tab = await getActiveTab();
    if (!tab || !tab.id) return;
    await sendTabMessage(tab.id, { type: 'LLT_START_PICKER' });
    window.close();
  });

  els.clearPickerBtn.addEventListener('click', async () => {
    const tab = await getActiveTab();
    if (tab && tab.url) {
      try {
        const host = new URL(tab.url).hostname;
        const updated = { ...(settings.customSelectors || {}) };
        delete updated[host];
        settings = { ...settings, customSelectors: updated };
        if (api && api.storage && api.storage.local) {
          await new Promise((resolve) => api.storage.local.set({ customSelectors: updated }, resolve));
        }
      } catch {
        // ignore URL parse error
      }
    }
    if (tab && tab.id) {
      await sendTabMessage(tab.id, { type: 'LLT_CLEAR_CUSTOM_SELECTOR' });
    }
    refreshStatus();
  });

  els.copyDebugBtn.addEventListener('click', async () => {
    const tab = await getActiveTab();
    const engine = await sendRuntimeMessage({ type: 'LLT_GET_ENGINE_STATUS', force: false });
    const page = tab && tab.id ? await sendTabMessage(tab.id, { type: 'LLT_GET_PAGE_STATUS' }) : null;
    const dump = JSON.stringify({ settings, engine, page }, null, 2);
    try {
      await navigator.clipboard.writeText(dump);
      els.copyDebugBtn.textContent = 'Copied ✓';
      setTimeout(() => { els.copyDebugBtn.textContent = 'Copy Debug Info'; }, 1800);
    } catch {
      els.errorHint.textContent = dump.slice(0, 220);
      els.errorHint.hidden = false;
    }
  });

  if (els.updateViewBtn) {
    els.updateViewBtn.addEventListener('click', () => openUpdateModal(latestUpdate));
  }
  if (els.updateCloseBtn) {
    els.updateCloseBtn.addEventListener('click', closeUpdateModal);
  }
  if (els.updateLaterBtn) {
    els.updateLaterBtn.addEventListener('click', closeUpdateModal);
  }
  if (els.updateDownloadBtn) {
    els.updateDownloadBtn.addEventListener('click', () => {
      if (latestUpdate) openExternalUrl(latestUpdate.downloadUrl || latestUpdate.releaseUrl);
    });
  }
  if (els.updateSkipBtn) {
    els.updateSkipBtn.addEventListener('click', async () => {
      if (latestUpdate && updater) {
        await updater.skipVersion(latestUpdate.latestVersion);
      }
      if (els.updateBanner) els.updateBanner.hidden = true;
      closeUpdateModal();
    });
  }
  if (els.checkUpdateBtn) {
    els.checkUpdateBtn.addEventListener('click', () => runUpdateCheck({ force: true }));
  }

  refreshStatus();
  runUpdateCheck({ force: false });
})();
